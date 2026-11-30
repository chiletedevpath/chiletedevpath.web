export const PILOT_ORIGIN = "https://piloto.chiletedevpath.com";
export const TEST_PLATFORM_URL = "https://znsuiyxhsfiknzieevmy.supabase.co";

export function platformEnabled(env) {
  if (env.PUBLIC_PLATFORM_PILOT !== "true") return Boolean(env.DEV);
  if (
    env.PUBLIC_PLATFORM_PILOT_ORIGIN !== PILOT_ORIGIN ||
    env.PUBLIC_PLATFORM_URL !== TEST_PLATFORM_URL ||
    !env.PUBLIC_PLATFORM_PUBLISHABLE_KEY?.startsWith("sb_publishable_")
  )
    throw new Error("Invalid isolated pilot configuration");
  return true;
}

export function platformOriginAllowed(origin, env, registration = false) {
  if (env.PUBLIC_PLATFORM_PILOT === "true") {
    return platformEnabled(env) && origin === PILOT_ORIGIN;
  }
  if (!env.DEV) return false;
  if (registration) return origin === "http://127.0.0.1:4401";
  try {
    const url = new URL(origin);
    return url.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  } catch {
    return false;
  }
}
