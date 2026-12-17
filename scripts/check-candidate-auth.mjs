import { pathToFileURL } from "node:url";
import { TEST_PLATFORM_URL } from "../src/data/platform-environment.js";

export async function checkCandidateAuth(env, request = fetch) {
  const url = env.CDP_CANDIDATE_SUPABASE_URL;
  const key = env.CDP_CANDIDATE_PUBLISHABLE_KEY;
  if (
    !/^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(url ?? "") ||
    url === TEST_PLATFORM_URL ||
    !key?.startsWith("sb_publishable_")
  )
    throw new Error("Se requiere un proyecto Supabase distinto del piloto y su clave publicable.");

  const response = await request(`${url}/auth/v1/settings`, {
    headers: { apikey: key },
    redirect: "error",
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error(`No se pudo verificar Auth (HTTP ${response.status}).`);
  const settings = await response.json();
  if (settings.disable_signup !== true)
    throw new Error("El registro publico no esta confirmado como deshabilitado.");
  if (settings.external?.anonymous_users !== false || settings.external?.email !== true)
    throw new Error("No se confirmo el acceso por correo sin usuarios anonimos.");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    await checkCandidateAuth(process.env);
    console.log(
      "Auth candidato: registro cerrado, acceso anonimo deshabilitado y correo habilitado.",
    );
    console.log("Todavia falta comprobar una invitacion real y el inicio de sesion.");
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
