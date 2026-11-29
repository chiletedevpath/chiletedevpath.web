import { test, expect } from "@playwright/test";
import { createRecoveryStorage } from "../../src/scripts/platform/recovery-storage.js";

const requestPath = "/acceso/recuperacion/solicitar/";
const returnPath = "/acceso/recuperacion/restablecer/";
const id = "00000000-0000-4000-8000-000000000001";
const user = (mfa) => ({
  id,
  aud: "authenticated",
  role: "authenticated",
  email: "student@example.invalid",
  email_confirmed_at: "2026-01-01T00:00:00Z",
  user_metadata: {},
  app_metadata: {},
  factors: mfa ? [{ id: "test-factor", factor_type: "totp", status: "verified" }] : [],
});
const session = (mfa, aal = "aal1") => ({
  access_token: [
    Buffer.from('{"alg":"HS256"}').toString("base64url"),
    Buffer.from(
      JSON.stringify({
        sub: id,
        aal,
        exp: Math.floor(Date.now() / 1000) + 3600,
        amr: [{ method: "password", timestamp: Math.floor(Date.now() / 1000) }],
      }),
    ).toString("base64url"),
    "fake-signature",
  ].join("."),
  refresh_token: "fake-refresh",
  token_type: "bearer",
  expires_in: 3600,
  user: user(mfa),
});

async function backend(
  page,
  {
    mfa = false,
    rejectRequest = false,
    rejectExchange = false,
    rejectUpdate = false,
    failLogoutOnce = false,
  } = {},
) {
  const calls = { recover: 0, exchange: 0, update: 0, logout: 0, challenge: 0 };
  let failLogout = failLogoutOnce;
  await page.route("https://*.supabase.co/**", (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const respond = (body, status = 200) =>
      route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
    if (url.pathname === "/auth/v1/recover") {
      calls.recover++;
      expect(req.postDataJSON().code_challenge_method).toBe("s256");
      expect(req.postDataJSON().code_challenge).toBeTruthy();
      expect(url.searchParams.get("redirect_to")).toContain(returnPath);
      return rejectRequest ? respond({ msg: "not allowed" }, 422) : respond({});
    }
    if (url.pathname === "/auth/v1/token") {
      calls.exchange++;
      expect(url.searchParams.get("grant_type")).toBe("pkce");
      expect(req.postDataJSON().code_verifier).toBeTruthy();
      return rejectExchange
        ? respond({ msg: "expired", error_code: "otp_expired" }, 400)
        : respond(session(mfa));
    }
    if (url.pathname === "/auth/v1/user") {
      if (req.method() === "PUT") {
        calls.update++;
        expect(Object.keys(req.postDataJSON()).sort()).toEqual([
          "code_challenge",
          "code_challenge_method",
          "password",
        ]);
        expect(req.postDataJSON().code_challenge).toBeNull();
        expect(req.postDataJSON().code_challenge_method).toBeNull();
        return rejectUpdate ? respond({ msg: "weak password" }, 422) : respond(user(mfa));
      }
      return respond(user(mfa));
    }
    if (url.pathname.endsWith("/challenge")) {
      calls.challenge++;
      return respond({ id: "fake-challenge", expires_at: Math.floor(Date.now() / 1000) + 300 });
    }
    if (url.pathname.endsWith("/verify")) return respond(session(mfa, "aal2"));
    if (url.pathname === "/auth/v1/logout") {
      calls.logout++;
      if (url.searchParams.get("scope") === "global") {
        if (failLogout) {
          failLogout = false;
          return respond({ msg: "rate limit" }, 429);
        }
      }
      return respond({});
    }
    throw new Error(`Unexpected endpoint: ${url.pathname}`);
  });
  return calls;
}

async function request(page) {
  await page.goto(requestPath);
  await page.locator("#recovery-email").fill("student@example.invalid");
  await page.locator("#recovery-request button").click();
  await expect(page.locator("#recovery-status")).toContainText("Si la cuenta permite");
}
async function password(page) {
  await page.locator("#recovery-password").fill("synthetic-new-password-only");
  await page.locator("#recovery-confirm").fill("synthetic-new-password-only");
  await page.locator("#recovery-update button").click();
}

test("almacén conserva solo PKCE temporal, no sesiones", () => {
  const data = new Map();
  const disk = {
    get length() {
      return data.size;
    },
    key(i) {
      return [...data.keys()][i];
    },
    getItem(k) {
      return data.get(k) || null;
    },
    setItem(k, v) {
      data.set(k, v);
    },
    removeItem(k) {
      data.delete(k);
    },
  };
  let now = 1000;
  const vault = createRecoveryStorage(disk, () => now);
  vault.storage.setItem("cdp-recovery", "secret-session-fixture");
  vault.storage.setItem("cdp-recovery-code-verifier", '"verifier/recovery"');
  expect([...data.values()].join()).not.toContain("secret-session");
  expect(vault.storage.getItem("cdp-recovery")).toBe("secret-session-fixture");
  expect(createRecoveryStorage(disk, () => now).storage.getItem("cdp-recovery")).toBeNull();
  now += 300001;
  expect(vault.storage.getItem("cdp-recovery-code-verifier")).toBeNull();
  disk.setItem("unrelated", "keep");
  vault.clear();
  expect(disk.getItem("unrelated")).toBe("keep");
});

for (const rejectRequest of [false, true])
  test(`solicitud genérica y espera local: ${rejectRequest}`, async ({ page }) => {
    const calls = await backend(page, { rejectRequest });
    await request(page);
    await page.locator("#recovery-email").fill("another@example.invalid");
    await page.locator("#recovery-request button").click();
    await expect(page.locator("#recovery-status")).toContainText("Espera un minuto");
    expect(calls.recover).toBe(1);
  });

test("recuperación completa limpia URL y requiere acceso nuevo", async ({ page }) => {
  const calls = await backend(page);
  await request(page);
  await page.goto(`${returnPath}?code=synthetic-recovery-code`);
  await expect(page.locator("#recovery-update")).toBeVisible();
  expect(page.url()).not.toContain("code=");
  await page.locator("#recovery-password").fill("short");
  await page.locator("#recovery-confirm").fill("different");
  await page.locator("#recovery-update button").click();
  await expect(page.locator("#recovery-status")).toContainText("12 y 128");
  expect(calls.update).toBe(0);
  await password(page);
  await expect(page.locator("#recovery-status")).toContainText(
    "cierre global de sesiones confirmado",
  );
  expect(calls.update).toBe(1);
  expect(calls.logout).toBe(1);
  await expect(page.locator("#recovery-password")).toHaveValue("");
  expect(
    await page.evaluate(
      () => Object.keys(localStorage).filter((k) => k.startsWith("cdp-recovery:")).length,
    ),
  ).toBe(0);
  await page.reload();
  await expect(page.locator("#recovery-update")).toBeHidden();
});

test("enlace usado o vencido y enlace sin verificador no abren formulario", async ({ page }) => {
  const calls = await backend(page, { rejectExchange: true });
  await request(page);
  await page.goto(`${returnPath}?code=expired-code`);
  await expect(page.locator("#recovery-status")).toContainText("caducó");
  await expect(page.locator("#recovery-update")).toBeHidden();
  const exchanges = calls.exchange;
  await page.goto(`${returnPath}?code=expired-code`);
  await expect(page.locator("#recovery-status")).toContainText("caducó");
  expect(calls.exchange).toBe(exchanges);
  expect(calls.update).toBe(0);
});

test("recuperar contraseña no omite MFA", async ({ page }) => {
  const calls = await backend(page, { mfa: true });
  await request(page);
  await page.goto(`${returnPath}?code=mfa-recovery-code`);
  await expect(page.locator("#recovery-mfa")).toBeVisible();
  await expect(page.locator("#recovery-update")).toBeHidden();
  expect(calls.update).toBe(0);
  await page.locator("#recovery-code").fill("123456");
  await page.locator("#recovery-mfa button").click();
  await expect(page.locator("#recovery-update")).toBeVisible();
  expect(calls.challenge).toBe(1);
  await password(page);
  await expect(page.locator("#recovery-status")).toContainText(
    "cierre global de sesiones confirmado",
  );
});

test("cambio confirmado no oculta un fallo del cierre global", async ({ page }) => {
  const calls = await backend(page, { failLogoutOnce: true });
  await request(page);
  await page.goto(`${returnPath}?code=recovery-code`);
  await expect(page.locator("#recovery-update")).toBeVisible();
  await password(page);
  await expect(page.locator("#recovery-status")).toContainText("no se confirmó el cierre global");
  await page.locator("#recovery-revoke").click();
  await expect(page.locator("#recovery-status")).toContainText(
    "cierre global de sesiones confirmado",
  );
  expect(calls.update).toBe(1);
  expect(calls.logout).toBe(2);
});

test("error del servidor no confirma cambio; móvil y teclado", async ({ page }) => {
  await backend(page, { rejectUpdate: true });
  await request(page);
  await page.goto(`${returnPath}?code=recovery-code`);
  await expect(page.locator("#recovery-update")).toBeVisible();
  for (const width of [1440, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  }
  await page.locator("#recovery-password").fill("synthetic-new-password-only");
  await page.keyboard.press("Tab");
  await expect(page.locator("#recovery-confirm")).toBeFocused();
  await page.keyboard.type("synthetic-new-password-only");
  await page.keyboard.press("Enter");
  await expect(page.locator("#recovery-status")).toContainText("No se confirmó el cambio");
  await expect(page.locator("#recovery-revoke")).toBeHidden();
});
