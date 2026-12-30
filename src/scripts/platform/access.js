import { createClient } from "@supabase/supabase-js";
import QRCode from "qrcode";
import { initLearningProgress } from "./learning-progress.js";
import { initProtectedContent } from "./protected-content.js";
import { initProfile } from "./profile.js";
import { checkSession } from "./session-check.js";
import { initOwnerPanel } from "./owner-panel.js";
import { initAccountDeletion } from "./account-deletion.js";
import { createTabSession } from "./tab-session.js";
import { accessResetPath } from "./access-embedded.js";
import { platformOriginAllowed } from "../../data/platform-environment.js";

export async function initAccess(root) {
  const $ = (selector) => root.querySelector(selector);
  const status = (message) => {
    $("#access-status").textContent = message;
  };
  if (!platformOriginAllowed(location.origin, import.meta.env)) {
    $("#access-login").hidden = true;
    status("Este acceso no está habilitado en esta dirección.");
    return;
  }
  const url = root.dataset.url;
  const key = root.dataset.key;
  const candidate = root.dataset.candidate === "true";
  if (!url || !key?.startsWith("sb_publishable_")) {
    status("El servicio de acceso no está configurado.");
    $("#access-login button[type='submit']").disabled = true;
    return;
  }
  let browserStorage;
  try {
    browserStorage = sessionStorage;
  } catch {
    browserStorage = { getItem: () => null, setItem() {}, removeItem() {} };
  }
  const tabSession = createTabSession(browserStorage);
  const shouldRestore = tabSession.enabled;
  const storageKey = `cdp-private-${crypto.randomUUID()}`;
  tabSession.rekey(storageKey);
  $("#access-remember-tab").checked = shouldRestore;
  const client = createClient(url, key, {
    auth: {
      persistSession: true,
      storageKey,
      storage: tabSession,
      autoRefreshToken: true,
      detectSessionInUrl: false,
    },
    global: {
      fetch: (input, init) =>
        fetch(input, { ...init, cache: "no-store", signal: AbortSignal.timeout(20000) }),
    },
  });
  if (new URLSearchParams(location.search).get("expired") === "1") {
    history.replaceState(null, "", location.pathname);
    status("La sesión ya no puede renovarse. Vuelve a iniciar sesión.");
  }
  const learning = initLearningProgress(client, root);
  const content = initProtectedContent(client, root);
  const profile = initProfile(client, root);
  const owner = initOwnerPanel(client, root);
  const deletion = initAccountDeletion(client, root, async () => {
    await client.auth.signOut({ scope: "local" });
    clearPrivate();
    location.replace(accessResetPath());
  });
  const activatePersonal = async () => {
    await Promise.all([profile.activate(), learning.activate(), content.activate()]);
    await deletion.activate();
    root.dispatchEvent(new CustomEvent("learning:personal-ready"));
  };
  let factorId = null;
  let pendingFactor = null;
  let busy = false;
  let generation = 0;
  let expiryTimer;
  const resetCandidateCode = () => {
    if (!candidate) return;
    $("#access-password").value = "";
    $("#access-password").required = false;
    $("#access-resend").hidden = true;
    $("#access-login button[type='submit']").textContent = "Enviar código";
  };
  if (candidate) {
    $("#access-email").addEventListener("input", resetCandidateCode);
    $("#access-resend").addEventListener("click", () => {
      if (busy) return;
      resetCandidateCode();
      $("#access-login").requestSubmit();
    });
  }
  const scheduleExpiry = () => {
    clearTimeout(expiryTimer);
    if (tabSession.enabled)
      expiryTimer = setTimeout(() => {
        tabSession.clear();
        clearPrivate();
        client.auth.stopAutoRefresh();
        location.replace(accessResetPath(true));
      }, tabSession.remaining);
  };
  const authButtons = () =>
    [...root.querySelectorAll(".access button")].filter(
      (button) =>
        !button.closest(
          "#learning-personal, #workspace-materials, #profile-personal, #owner-panel, #account-deletion",
        ),
    );
  const clearQr = () => {
    $("#access-qr").removeAttribute("src");
    $("#access-qr-panel").hidden = true;
  };
  const clearPrivate = () => {
    root.dataset.workspaceView = "learning-personal";
    root
      .querySelectorAll("[data-workspace-link]")
      .forEach((link) => link.removeAttribute("aria-current"));
    root.querySelector('[href="#learning-personal"]').setAttribute("aria-current", "location");
    $("#workspace-owner-link").hidden = true;
    owner.reset();
    deletion.reset();
    learning.reset();
    content.reset();
    profile.reset();
    generation++;
    clearQr();
    $("#access-code").value = "";
    $("#access-password").value = "";
    resetCandidateCode();
    $("#access-identity").textContent = "";
    $("#access-permission").textContent = "";
    $("#access-session").hidden = true;
    $("#access-verify").hidden = true;
    $("#access-verified").hidden = true;
    $("#access-enroll").hidden = true;
    $("#access-login").hidden = false;
    factorId = null;
    pendingFactor = null;
  };
  const run = async (action, restoreFocus = true) => {
    if (busy) return;
    busy = true;
    authButtons().forEach((button) => (button.disabled = true));
    try {
      await action();
    } catch {
      status("No se pudo completar la operación. Comprueba la conexión e inténtalo de nuevo.");
    } finally {
      busy = false;
      authButtons().forEach((button) => (button.disabled = false));
      const target = !$("#access-session").hidden
        ? !$("#access-verified").hidden
          ? $("#access-logout")
          : !$("#access-verify").hidden
            ? $("#access-code")
            : $("#access-start-enroll")
        : $("#access-password");
      if (restoreFocus) target.focus();
    }
  };
  const checkPermission = async () => {
    const { data, error } = await client.auth.mfa.getAuthenticatorAssuranceLevel();
    if (error || data?.currentLevel !== "aal2") throw new Error("MFA not verified");
    // Permission is decided by the database RPC, not the browser's email or claims.
    const { error: permissionError } = await client.rpc("owner_student_directory");
    $("#access-verified").hidden = false;
    $("#access-level").textContent = "Segundo factor verificado";
    $("#access-verify").hidden = true;
    $("#access-enroll").hidden = true;
    clearQr();
    pendingFactor = null;
    $("#access-permission").textContent = permissionError
      ? "MFA activo. No se ha confirmado acceso de propietario; no se habilitan operaciones administrativas."
      : "MFA activo y permiso de propietario confirmado por la base de datos.";
    $("#workspace-owner-link").hidden = !!permissionError;
    status(
      permissionError
        ? "Segundo factor verificado. Acceso administrativo no confirmado."
        : "Acceso de propietario verificado con segundo factor.",
    );
    $("#access-logout").focus();
    await activatePersonal();
    if (!permissionError) await owner.activate();
  };
  $("#access-login").addEventListener("submit", (event) => {
    event.preventDefault();
    run(async () => {
      status("Comprobando acceso…");
      tabSession.enable($("#access-remember-tab").checked);
      const password = $("#access-password").value;
      $("#access-password").value = "";
      const email = $("#access-email").value.trim();
      if (candidate && !password) {
        const { error } = await client.auth.signInWithOtp({
          email,
          options: { shouldCreateUser: false },
        });
        status(
          error
            ? "No se pudo solicitar el código. Inténtalo más tarde."
            : "Si tu cuenta tiene acceso, recibirás un código por correo.",
        );
        if (!error) {
          $("#access-password").required = true;
          $("#access-resend").hidden = false;
          $("#access-login button[type='submit']").textContent = "Verificar código";
        }
        return;
      }
      const { data, error } = candidate
        ? await client.auth.verifyOtp({ email, token: password, type: "email" })
        : await client.auth.signInWithPassword({ email, password });
      if (error || !data.user) {
        tabSession.clear();
        status("No se pudo iniciar sesión. Revisa tus credenciales o inténtalo más tarde.");
        return;
      }
      scheduleExpiry();
      if (!data.user.email_confirmed_at) {
        await client.auth.signOut({ scope: "local" });
        clearPrivate();
        status("El correo debe estar confirmado antes de usar el acceso personal.");
        return;
      }
      $("#access-login").hidden = true;
      $("#access-session").hidden = false;
      $("#access-identity").textContent = data.user.email || "Cuenta autenticada";
      const factors = await client.auth.mfa.listFactors();
      if (factors.error) throw factors.error;
      const verified = factors.data.totp.find((factor) => factor.status === "verified");
      if (verified) {
        factorId = verified.id;
        $("#access-verify").hidden = false;
        status("Introduce el código actual de tu aplicación autenticadora.");
        $("#access-code").focus();
      } else {
        $("#access-enroll").hidden = false;
        $("#access-verified").hidden = false;
        $("#access-level").textContent = "Acceso personal";
        $("#access-permission").textContent =
          "Puedes consultar y guardar tu propio avance. Este acceso no habilita operaciones administrativas.";
        status("Sesión iniciada. El autenticador es opcional para tu avance personal.");
        await activatePersonal();
      }
    });
  });
  $("#access-start-enroll").addEventListener("click", () =>
    run(async () => {
      status("Preparando autenticador…");
      const epoch = generation;
      const { data, error } = await client.auth.mfa.enroll({
        factorType: "totp",
        friendlyName: `Chilete DevPath ${new Date().toISOString()}`,
      });
      if (error) throw error;
      learning.reset();
      content.reset();
      profile.reset();
      $("#access-verified").hidden = true;
      factorId = data.id;
      pendingFactor = data.id;
      const bitmap = await QRCode.toDataURL(data.totp.uri, {
        width: 240,
        margin: 4,
        errorCorrectionLevel: "M",
      });
      if (epoch !== generation) return;
      $("#access-qr").src = bitmap;
      $("#access-qr-panel").hidden = false;
      $("#access-verify").hidden = false;
      $("#access-enroll").hidden = true;
      status("Escanea el QR y escribe el código de seis dígitos. No compartas el QR ni el código.");
      $("#access-code").focus();
    }),
  );
  $("#access-cancel-enroll").addEventListener("click", () =>
    run(async () => {
      if (!pendingFactor) return;
      const { error } = await client.auth.mfa.unenroll({ factorId: pendingFactor });
      if (error) throw error;
      factorId = null;
      pendingFactor = null;
      clearQr();
      $("#access-code").value = "";
      $("#access-verify").hidden = true;
      $("#access-enroll").hidden = false;
      $("#access-verified").hidden = false;
      $("#access-level").textContent = "Acceso personal";
      status("Configuración cancelada. Tu acceso personal continúa sin segundo factor.");
      await activatePersonal();
    }),
  );
  $("#access-verify").addEventListener("submit", (event) => {
    event.preventDefault();
    run(async () => {
      const code = $("#access-code").value.trim();
      if (!factorId || !/^\d{6}$/.test(code)) {
        status("Introduce un código de seis dígitos.");
        return;
      }
      $("#access-code").value = "";
      status("Verificando segundo factor…");
      const { error } = await client.auth.mfa.challengeAndVerify({ factorId, code });
      if (error) {
        status(
          "No se pudo verificar el código. Usa el código actual y revisa la hora de tu dispositivo.",
        );
        return;
      }
      await checkPermission();
    });
  });
  $("#access-logout").addEventListener("click", () =>
    run(async () => {
      try {
        if (pendingFactor) await client.auth.mfa.unenroll({ factorId: pendingFactor });
        await client.auth.signOut({ scope: "local" });
      } finally {
        tabSession.clear();
        clearTimeout(expiryTimer);
        clearPrivate();
        location.replace(accessResetPath());
      }
    }),
  );
  let lastSessionCheck = -Infinity;
  const verifySession = () => {
    lastSessionCheck = Date.now();
    return async () => {
      status("Comprobando la sesión…");
      const epoch = generation;
      const result = await checkSession(client);
      if (epoch !== generation) return;
      if (result === "revoked") {
        tabSession.clear();
        clearPrivate();
        client.auth.stopAutoRefresh();
        // Reload destroys the in-memory client even if remote logout is unavailable.
        location.replace(accessResetPath(true));
        return;
      }
      status(
        result === "verified"
          ? "Sesión renovada y vigente."
          : "No se pudo comprobar la sesión. No se ha confirmado una revocación; inténtalo más tarde.",
      );
    };
  };
  $("#access-check-session").addEventListener("click", () => run(verifySession()));
  const checkOnReturn = () => {
    if (
      document.visibilityState !== "visible" ||
      $("#access-session").hidden ||
      busy ||
      Date.now() - lastSessionCheck < 60000
    )
      return;
    run(verifySession(), false);
  };
  document.addEventListener("visibilitychange", checkOnReturn);
  window.addEventListener("focus", () => {
    if (window.parent === window) checkOnReturn();
  });
  root.addEventListener("learning:check-session", checkOnReturn);
  window.addEventListener("online", checkOnReturn);
  window.addEventListener("pagehide", () => {
    clearTimeout(expiryTimer);
    clearPrivate();
    client.auth.stopAutoRefresh();
  });
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) location.reload();
  });
  client.auth.onAuthStateChange((event) => {
    if (event === "SIGNED_OUT") {
      tabSession.clear();
      clearPrivate();
      status("Sesión cerrada.");
    }
  });
  if (shouldRestore)
    await run(async () => {
      status("Validando tu sesión de esta pestaña…");
      const result = await checkSession(client);
      if (result !== "verified" || !tabSession.enabled) {
        tabSession.clear();
        clearPrivate();
        status("No se pudo restaurar la sesión. Inicia sesión nuevamente.");
        return;
      }
      const { data, error } = await client.auth.getUser();
      if (error || !data.user?.email_confirmed_at) {
        tabSession.clear();
        clearPrivate();
        return;
      }
      const factors = await client.auth.mfa.listFactors();
      if (factors.error) {
        tabSession.clear();
        clearPrivate();
        return;
      }
      const verified = factors.data.totp.find((factor) => factor.status === "verified");
      $("#access-login").hidden = true;
      $("#access-session").hidden = false;
      $("#access-identity").textContent = data.user.email || "Cuenta autenticada";
      scheduleExpiry();
      if (verified) {
        const assurance = await client.auth.mfa.getAuthenticatorAssuranceLevel();
        if (!assurance.error && assurance.data?.currentLevel === "aal2") await checkPermission();
        else {
          factorId = verified.id;
          $("#access-verify").hidden = false;
          status("Verifica tu autenticador para continuar.");
        }
      } else {
        $("#access-enroll").hidden = false;
        $("#access-verified").hidden = false;
        $("#access-level").textContent = "Acceso personal";
        status(
          "Sesión restaurada en esta pestaña. Caduca como máximo a los 30 minutos del acceso.",
        );
        await activatePersonal();
      }
    }, false);
}
