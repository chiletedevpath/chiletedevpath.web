import { createClient } from "@supabase/supabase-js";
import { createRecoveryStorage } from "./recovery-storage.js";
import { platformOriginAllowed } from "../../data/platform-environment.js";

export async function initRecovery(root) {
  const $ = (selector) => root.querySelector(selector);
  const status = (message) => {
    $("#recovery-status").textContent = message;
  };
  const callback = root.dataset.mode === "restablecer";
  const params = new URLSearchParams(location.search);
  const code = params.get("code");
  const flowId = params.get("sb_flow_id");
  const invalid = params.has("error") || !!location.hash;
  // Remove callback material before any request or interaction.
  history.replaceState(null, "", location.pathname);
  if (
    !platformOriginAllowed(location.origin, import.meta.env) ||
    !root.dataset.key?.startsWith("sb_publishable_") ||
    !root.dataset.url
  ) {
    status("La recuperación no está habilitada en esta dirección.");
    return;
  }
  let vault;
  try {
    vault = createRecoveryStorage(localStorage);
  } catch {
    status("El navegador no permite preparar la recuperación. Revisa el almacenamiento del sitio.");
    return;
  }
  const client = createClient(root.dataset.url, root.dataset.key, {
    auth: {
      flowType: "pkce",
      persistSession: true,
      storage: vault.storage,
      storageKey: "cdp-recovery",
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
    global: {
      fetch: (input, init) =>
        fetch(input, { ...init, cache: "no-store", signal: AbortSignal.timeout(20000) }),
    },
  });
  let ready = false;
  let busy = false;
  let factor = null;
  let epoch = 0;
  let nextRequest = 0;
  const wipeFields = () => {
    for (const id of ["#recovery-password", "#recovery-confirm", "#recovery-code"])
      $(id).value = "";
  };
  window.addEventListener("pagehide", () => {
    epoch++;
    ready = false;
    wipeFields();
    client.auth.stopAutoRefresh();
    // Preserve a pending request's verifier, but never the callback session.
    if (callback) vault.clear();
  });
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) location.reload();
  });
  $("#recovery-request").addEventListener("submit", async (event) => {
    event.preventDefault();
    if (callback || busy) return;
    if (Date.now() < nextRequest) {
      status("Espera un minuto antes de solicitar otro enlace.");
      return;
    }
    busy = true;
    nextRequest = Date.now() + 60000;
    $("#recovery-request button").disabled = true;
    const generation = epoch;
    const email = $("#recovery-email").value.trim();
    $("#recovery-email").value = "";
    vault.clear();
    status("Procesando la solicitud…");
    try {
      await client.auth.resetPasswordForEmail(email, {
        redirectTo: `${location.origin}/acceso/recuperacion/restablecer/`,
      });
    } catch {
      /* Same response for all accounts and provider failures. */
    } finally {
      if (generation === epoch) {
        status(
          "Si la cuenta permite recuperar el acceso y el envío está disponible, recibirás un enlace. Revisa también spam. Puedes solicitar otro dentro de un minuto.",
        );
        busy = false;
        $("#recovery-request button").disabled = false;
      }
    }
  });
  $("#recovery-mfa").addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!factor || busy) return;
    const value = $("#recovery-code").value;
    $("#recovery-code").value = "";
    if (!/^\d{6}$/.test(value)) return;
    busy = true;
    const generation = epoch;
    $("#recovery-mfa button").disabled = true;
    try {
      const { error } = await client.auth.mfa.challengeAndVerify({ factorId: factor, code: value });
      if (generation !== epoch) return;
      if (error) throw error;
      ready = true;
      $("#recovery-mfa").hidden = true;
      $("#recovery-update").hidden = false;
      status("Autenticador verificado. Elige una contraseña nueva.");
      $("#recovery-password").focus();
    } catch {
      if (generation === epoch)
        status("No se pudo verificar el código. Usa el código actual del autenticador.");
    } finally {
      if (generation === epoch) {
        busy = false;
        $("#recovery-mfa button").disabled = false;
      }
    }
  });
  const revoke = async () => {
    const { error } = await client.auth.signOut({ scope: "global" });
    if (error) throw error;
    vault.clear();
    $("#recovery-revoke").hidden = true;
    status(
      "Contraseña actualizada y cierre global de sesiones confirmado. Los tokens de acceso ya emitidos pueden seguir vigentes hasta caducar. Vuelve a iniciar sesión.",
    );
  };
  $("#recovery-revoke").addEventListener("click", async () => {
    if (busy) return;
    busy = true;
    $("#recovery-revoke").disabled = true;
    try {
      await revoke();
    } catch {
      status(
        "La contraseña cambió, pero no se confirmó el cierre global. Reinténtalo antes de salir.",
      );
    } finally {
      busy = false;
      $("#recovery-revoke").disabled = false;
    }
  });
  $("#recovery-update").addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!ready || busy) return;
    const password = $("#recovery-password").value;
    if (
      Array.from(password).length < 12 ||
      Array.from(password).length > 128 ||
      password !== $("#recovery-confirm").value
    ) {
      status("Usa entre 12 y 128 caracteres y escribe la misma contraseña en ambos campos.");
      return;
    }
    busy = true;
    const generation = epoch;
    wipeFields();
    $("#recovery-update button").disabled = true;
    status("Actualizando la contraseña…");
    try {
      const { error } = await client.auth.updateUser({ password });
      if (generation !== epoch) return;
      if (error) throw error;
      ready = false;
      $("#recovery-update").hidden = true;
      $("#recovery-revoke").hidden = false;
      try {
        await revoke();
      } catch {
        status(
          "La contraseña cambió, pero no se confirmó el cierre global. Pulsa Cerrar sesiones antes de salir.",
        );
      }
    } catch {
      if (generation === epoch)
        status(
          "No se confirmó el cambio. El enlace puede haber caducado o la contraseña no cumplir los requisitos del servidor. Solicita otro enlace si persiste.",
        );
    } finally {
      if (generation === epoch) {
        busy = false;
        $("#recovery-update button").disabled = false;
      }
    }
  });
  if (!callback) {
    $("#recovery-request").hidden = false;
    status(
      "Recibirás un enlace para elegir una contraseña nueva. Ábrelo en este mismo navegador y origen local.",
    );
    return;
  }
  if (
    invalid ||
    !code ||
    code.length > 2048 ||
    (flowId && !/^[a-zA-Z0-9_-]{1,128}$/.test(flowId))
  ) {
    status("El enlace no es válido o está incompleto. Solicita uno nuevo.");
    return;
  }
  status("Comprobando el enlace…");
  const generation = epoch;
  try {
    const { data, error } = await client.auth.exchangeCodeForSession(
      code,
      flowId ? { flowId } : undefined,
    );
    if (generation !== epoch) return;
    if (error || data?.redirectType !== "recovery") throw new Error("Not a recovery flow");
    const verified = await client.auth.getUser();
    if (generation !== epoch) return;
    if (verified.error || !verified.data.user?.email_confirmed_at)
      throw new Error("Invalid identity");
    factor = verified.data.user.factors?.find(
      (item) => item.factor_type === "totp" && item.status === "verified",
    )?.id;
    if (factor) {
      $("#recovery-mfa").hidden = false;
      status(
        "Esta cuenta tiene autenticador. Verifica su código; recuperar la contraseña no elimina MFA.",
      );
    } else {
      ready = true;
      $("#recovery-update").hidden = false;
      status("Enlace verificado. Elige una contraseña nueva.");
    }
  } catch {
    if (generation === epoch) {
      await client.auth.signOut({ scope: "local" }).catch(() => {});
      vault.clear();
      status(
        "El enlace caducó, ya fue utilizado o no pertenece a este navegador. Solicita uno nuevo.",
      );
    }
  }
}
