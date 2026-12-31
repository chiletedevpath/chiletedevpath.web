import { test, expect } from "@playwright/test";
import { serveReleaseArtifact } from "../fixtures/release-artifact.js";

const id = "00000000-0000-4000-8000-000000000009";
async function setup(
  page,
  { mfa = false, wrongIdentity = false, rejectOtp = false, failDeletion = false } = {},
) {
  await serveReleaseArtifact(page);
  let proof = false,
    secondFactor = false,
    deleted = 0;
  const identity = (proofSession = false) => ({
    id: proofSession && wrongIdentity ? "00000000-0000-4000-8000-000000000008" : id,
    email: "disposable@example.invalid",
    email_confirmed_at: "2026-01-01T00:00:00Z",
    aud: "authenticated",
    role: "authenticated",
    factors:
      proofSession && mfa
        ? [{ id: "fixture-factor", factor_type: "totp", status: "verified" }]
        : [],
  });
  const session = (proofSession) => ({
    access_token: [
      Buffer.from('{"alg":"HS256","typ":"JWT"}').toString("base64url"),
      Buffer.from(
        JSON.stringify({
          sub: identity(proofSession).id,
          aal: secondFactor ? "aal2" : "aal1",
          aud: "authenticated",
          role: "authenticated",
          exp: Math.floor(Date.now() / 1000) + 3600,
          proof: proofSession,
          amr: [{ method: "otp", timestamp: Math.floor(Date.now() / 1000) }],
        }),
      ).toString("base64url"),
      "fixture",
    ].join("."),
    refresh_token: "fixture",
    expires_in: 3600,
    token_type: "bearer",
    user: identity(proofSession),
  });
  await page.route("https://*.supabase.co/**", async (route) => {
    const request = route.request(),
      path = new URL(request.url()).pathname;
    const respond = (body, status = 200) =>
      route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
    let proofSession = false;
    try {
      proofSession =
        JSON.parse(
          Buffer.from(request.headers().authorization.split(".")[1], "base64url").toString(),
        ).proof === true;
    } catch {}
    if (path === "/auth/v1/otp") {
      expect(request.postDataJSON().create_user).toBe(false);
      return respond({});
    }
    if (path === "/auth/v1/verify") {
      const token = request.postDataJSON().token;
      if (token === "123456") return respond(session(false));
      if (token !== "654321" || rejectOtp)
        return respond({ code: "otp_expired", msg: "Expired" }, 403);
      proof = true;
      return respond(session(true));
    }
    if (path === "/auth/v1/user") return respond(identity(proofSession));
    if (path === "/auth/v1/logout") return respond({});
    if (path.endsWith("/challenge"))
      return respond({ id: "fixture-challenge", expires_at: Math.floor(Date.now() / 1000) + 300 });
    if (path.endsWith("/verify")) {
      if (request.postDataJSON().code !== "111111")
        return respond({ msg: "Invalid code", code: "mfa_verification_failed" }, 422);
      secondFactor = true;
      return respond(session(true));
    }
    if (path === "/rest/v1/rpc/can_delete_own_account") return respond(true);
    if (path === "/rest/v1/student_profiles")
      return respond({ user_id: id, display_name: "Cuenta ficticia" });
    if (path === "/rest/v1/student_progress") return respond(null);
    if (path === "/functions/v1/delete-account") {
      expect(proofSession).toBe(true);
      expect(proof).toBe(true);
      expect(request.postDataJSON()).toEqual({ confirmation: "ELIMINAR" });
      if (mfa) expect(secondFactor).toBe(true);
      deleted++;
      return respond(
        { code: failDeletion ? "DELETE_NOT_CONFIRMED" : "DELETED" },
        failDeletion ? 502 : 200,
      );
    }
    throw new Error(`Unexpected fixture endpoint: ${path}`);
  });
  await page.goto("https://chiletedevpath.com/acceso/");
  await page.locator("#access-email").fill("disposable@example.invalid");
  await page.locator("#access-login button[type=submit]").click();
  await expect(page.locator("#access-login button[type=submit]")).toHaveText("Verificar código");
  await page.locator("#access-password").fill("123456");
  await page.locator("#access-login button[type=submit]").click();
  await expect(page.locator("#workspace-greeting")).toHaveText("Hola, Cuenta ficticia.");
  await page.getByRole("link", { name: "Seguridad", exact: true }).click();
  await page.locator(".account-danger summary").click();
  await page.locator("#deletion-confirmation").fill("ELIMINAR");
  await expect(page.locator("#deletion-form button")).toBeDisabled();
  await page.locator("#deletion-send-code").click();
  await expect(page.locator("#deletion-reauth")).toBeVisible();
  await page.locator("#deletion-otp").fill("654321");
  await page.locator("#deletion-reauth button").click();
  return { deleted: () => deleted };
}

test("borrado requiere codigo nuevo y utiliza solo la sesion transitoria", async ({ page }) => {
  const result = await setup(page);
  await expect(page.locator("#deletion-reauth-status")).toContainText("Identidad verificada");
  await expect(page.locator("#deletion-form button")).toBeEnabled();
  await page.locator("#deletion-form button").click();
  await expect(page.locator("#access-login")).toBeVisible();
  expect(result.deleted()).toBe(1);
});

for (const [name, options] of [
  ["OTP incorrecto", { rejectOtp: true }],
  ["identidad distinta", { wrongIdentity: true }],
])
  test(`${name} no permite borrar ni sustituye la sesion principal`, async ({ page }) => {
    const result = await setup(page, options);
    await expect(page.locator("#deletion-reauth-status")).toContainText("No se pudo verificar");
    await expect(page.locator("#deletion-form button")).toBeDisabled();
    await expect(page.locator("#workspace-greeting")).toHaveText("Hola, Cuenta ficticia.");
    await expect(page.locator("#deletion-otp")).toHaveValue("");
    expect(result.deleted()).toBe(0);
  });

test("MFA no se omite despues de verificar el codigo del correo", async ({ page }) => {
  const result = await setup(page, { mfa: true });
  await expect(page.locator("#deletion-mfa-code")).toBeVisible();
  await expect(page.locator("#deletion-form button")).toBeDisabled();
  await page.locator("#deletion-mfa-code").fill("000000");
  await page.locator("#deletion-reauth button").click();
  await expect(page.locator("#deletion-reauth-status")).toContainText("No se pudo verificar");
  await expect(page.locator("#deletion-form button")).toBeDisabled();
  await page.locator("#deletion-mfa-code").fill("111111");
  await page.locator("#deletion-reauth button").click();
  await expect(page.locator("#deletion-form button")).toBeEnabled();
  await page.locator("#deletion-form button").click();
  await expect(page.locator("#access-login")).toBeVisible();
  expect(result.deleted()).toBe(1);
});

test("la verificacion caduca sin habilitar un borrado posterior", async ({ page }) => {
  await page.clock.install();
  const result = await setup(page);
  await expect(page.locator("#deletion-form button")).toBeEnabled();
  await page.clock.fastForward(300001);
  await expect(page.locator("#deletion-reauth-status")).toContainText("caducó");
  await expect(page.locator("#deletion-form button")).toBeDisabled();
  expect(result.deleted()).toBe(0);
});

test("un fallo de borrado exige reautenticar y conserva la sesion principal", async ({ page }) => {
  const result = await setup(page, { failDeletion: true });
  await expect(page.locator("#deletion-form button")).toBeEnabled();
  await page.locator("#deletion-form button").click();
  await expect(page.locator("#deletion-status")).toContainText("no confirmada");
  await expect(page.locator("#deletion-form button")).toBeDisabled();
  await expect(page.locator("#workspace-greeting")).toHaveText("Hola, Cuenta ficticia.");
  expect(result.deleted()).toBe(1);
});
