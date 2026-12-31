export const PILOT_ORIGIN = "https://piloto.chiletedevpath.com";
export const TEST_PLATFORM_URL = "https://znsuiyxhsfiknzieevmy.supabase.co";
export const CANDIDATE_PLATFORM_URL = "https://bpkjqxsvvhawfraliooh.supabase.co";
export const CANDIDATE_ORIGIN = "http://127.0.0.1:4402";
export const RELEASE_ORIGIN = "https://chiletedevpath.com";

export function platformEnabled(env) {
  if (env.PUBLIC_PLATFORM_RELEASE === "true" && env.PUBLIC_PLATFORM_CANDIDATE !== "true")
    throw new Error("Release requires the verified candidate");
  if (env.PUBLIC_PLATFORM_CANDIDATE === "true") {
    if (
      env.PUBLIC_PLATFORM_PILOT === "true" ||
      env.PUBLIC_PLATFORM_URL !== CANDIDATE_PLATFORM_URL ||
      !env.PUBLIC_PLATFORM_PUBLISHABLE_KEY?.startsWith("sb_publishable_") ||
      (env.PUBLIC_PLATFORM_RELEASE === "true" &&
        env.PUBLIC_PLATFORM_RELEASE_ORIGIN !== RELEASE_ORIGIN)
    )
      throw new Error("Invalid isolated candidate configuration");
    return true;
  }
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
  if (env.PUBLIC_PLATFORM_CANDIDATE === "true") {
    if (!platformEnabled(env) || registration) return false;
    if (env.PUBLIC_PLATFORM_RELEASE === "true") return origin === RELEASE_ORIGIN;
    return Boolean(env.DEV) && origin === CANDIDATE_ORIGIN;
  }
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
