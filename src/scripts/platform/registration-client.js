import { createClient } from "@supabase/supabase-js";
import { createRecoveryStorage } from "./recovery-storage.js";
import { platformOriginAllowed } from "../../data/platform-environment.js";

export function createRegistrationClient(root) {
  if (
    !platformOriginAllowed(location.origin, import.meta.env, true) ||
    root.dataset.url !== "https://znsuiyxhsfiknzieevmy.supabase.co" ||
    !root.dataset.key?.startsWith("sb_publishable_")
  )
    throw new Error("Invalid registration environment");
  const vault = createRecoveryStorage(localStorage, Date.now, {
    prefix: "cdp-registration:",
    keyPrefix: "cdp-registration-",
    lifetime: 15 * 60 * 1000,
  });
  const client = createClient(root.dataset.url, root.dataset.key, {
    auth: {
      flowType: "pkce",
      persistSession: true,
      storage: vault.storage,
      storageKey: "cdp-registration",
      detectSessionInUrl: false,
      autoRefreshToken: false,
    },
    global: {
      fetch: (input, init) =>
        fetch(input, { ...init, cache: "no-store", signal: AbortSignal.timeout(20000) }),
    },
  });
  return { client, vault };
}

export async function registerStudent(root, { name, email, password }) {
  const { client, vault } = createRegistrationClient(root);
  vault.clear();
  try {
    const { data, error } = await client.auth.signUp({
      email,
      password,
      options: {
        data: { display_name: name },
        emailRedirectTo: `${location.origin}/acceso/confirmacion/`,
      },
    });
    if (error) {
      console.warn("[registro] Solicitud rechazada", {
        status: error.status,
        code: error.code,
      });
      vault.clear();
      if (error.code === "signup_disabled") return "closed";
      if (error.status === 429) return "limited";
      if (error.code === "email_address_not_authorized" || error.code === "email_address_invalid")
        return "email";
      if (error.code === "unexpected_failure" && /sending.*email/i.test(error.message))
        return "mail";
      if (["hook_error", "hook_timeout", "hook_timeout_after_retry"].includes(error.code))
        return "gate";
      return "unavailable";
    }
    if (data.session) {
      await client.auth.signOut({ scope: "local" });
      vault.clear();
      return "configuration";
    }
    console.info("[registro] Solicitud respondida", {
      userReturned: Boolean(data.user),
      identitiesReturned: data.user?.identities?.length ?? 0,
      confirmationPending: Boolean(data.user && !data.user.email_confirmed_at),
    });
    if (!data.user?.id) {
      vault.clear();
      return "unavailable";
    }
    return "pending";
  } catch {
    console.warn("[registro] No se pudo obtener una respuesta válida");
    vault.clear();
    return "unavailable";
  } finally {
    client.auth.stopAutoRefresh();
  }
}
