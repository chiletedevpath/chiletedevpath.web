import { createRegistrationClient } from "./registration-client.js";

export async function confirmRegistration(root) {
  const params = new URLSearchParams(location.search);
  const code = params.get("code");
  const flowId = params.get("sb_flow_id");
  const invalid = params.has("error") || !!location.hash;
  history.replaceState(null, "", location.pathname);
  const status = root.querySelector("#confirmation-status");
  if (!code || invalid) {
    status.textContent =
      "El enlace no es válido o ya no está disponible. Intenta iniciar sesión o solicita un nuevo registro.";
    return;
  }
  let vault;
  let client;
  try {
    ({ client, vault } = createRegistrationClient(root));
    const { data, error } = await client.auth.exchangeCodeForSession(
      code,
      flowId ? { flowId } : undefined,
    );
    if (error || (data.redirectType && data.redirectType !== "signup"))
      throw new Error("Invalid confirmation");
    const verified = await client.auth.getUser();
    if (verified.error || !verified.data.user?.email_confirmed_at)
      throw new Error("Unconfirmed user");
    await client.auth.signOut({ scope: "local" });
    status.textContent = "Correo confirmado. Ya puedes iniciar sesión con tu contraseña.";
  } catch {
    status.textContent =
      "No se pudo confirmar el enlace. Ábrelo en el mismo navegador donde te registraste, antes de 15 minutos. Si ya confirmaste tu correo, intenta iniciar sesión.";
  } finally {
    vault?.clear();
    client?.auth.stopAutoRefresh();
  }
}
