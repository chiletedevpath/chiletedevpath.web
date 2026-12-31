import { createClient } from "@supabase/supabase-js";

export function initDeletionReauth(client, root, changed) {
  const $ = (selector) => root.querySelector(selector);
  let generation = 0,
    subject = null,
    busy = false,
    verifiedUntil = 0;
  let otpAccepted = false,
    factorId = null,
    verified = false,
    nextRequest = 0;
  let expiryTimer, cooldownTimer;
  let proofClient = null;
  const status = (message) => {
    $("#deletion-reauth-status").textContent = message;
  };
  const ready = () => !busy && verified && Date.now() < verifiedUntil;
  const render = () => {
    $("#deletion-send-code").disabled = busy || !subject || Date.now() < nextRequest;
    $("#deletion-reauth button").disabled = busy || !subject;
    changed();
  };
  const reset = () => {
    generation++;
    proofClient?.auth.stopAutoRefresh();
    proofClient = null;
    clearTimeout(expiryTimer);
    clearTimeout(cooldownTimer);
    subject = null;
    busy = false;
    verifiedUntil = 0;
    verified = false;
    otpAccepted = false;
    factorId = null;
    nextRequest = 0;
    $("#deletion-reauth").hidden = true;
    $("#deletion-email-code").hidden = false;
    $("#deletion-otp").value = "";
    $("#deletion-otp").required = true;
    $("#deletion-mfa").hidden = true;
    $("#deletion-mfa-code").value = "";
    $("#deletion-mfa-code").required = false;
    status("");
    render();
  };
  const activate = (id) => {
    reset();
    subject = id;
    render();
  };
  $("#deletion-send-code").addEventListener("click", async () => {
    if (busy || !subject || Date.now() < nextRequest) return;
    const epoch = generation;
    busy = true;
    verified = false;
    otpAccepted = false;
    factorId = null;
    verifiedUntil = 0;
    clearTimeout(expiryTimer);
    $("#deletion-otp").value = "";
    $("#deletion-mfa-code").value = "";
    $("#deletion-email-code").hidden = false;
    $("#deletion-otp").required = true;
    $("#deletion-mfa").hidden = true;
    $("#deletion-mfa-code").required = false;
    status("Solicitando código…");
    render();
    try {
      const identity = await client.auth.getUser();
      if (epoch !== generation) return;
      const user = identity.data?.user;
      if (identity.error || user?.id !== subject || !user.email_confirmed_at || !user.email)
        throw new Error();
      // Proof tokens remain transient and cannot replace the main account session.
      proofClient = createClient(root.dataset.url, root.dataset.key, {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
          detectSessionInUrl: false,
          storageKey: `cdp-delete-${crypto.randomUUID()}`,
        },
        global: {
          fetch: (input, init) =>
            fetch(input, { ...init, cache: "no-store", signal: AbortSignal.timeout(20000) }),
        },
      });
      nextRequest = Date.now() + 60000;
      cooldownTimer = setTimeout(render, 60000);
      const { error } = await proofClient.auth.signInWithOtp({
        email: user.email,
        options: { shouldCreateUser: false },
      });
      if (epoch !== generation) return;
      if (error) throw error;
      $("#deletion-reauth").hidden = false;
      status("Revisa tu correo e introduce el nuevo código.");
      $("#deletion-otp").focus();
    } catch {
      if (epoch === generation)
        status("No se pudo solicitar el código. Comprueba la sesión e inténtalo más tarde.");
    } finally {
      if (epoch === generation) {
        busy = false;
        render();
      }
    }
  });
  $("#deletion-reauth").addEventListener("submit", async (event) => {
    event.preventDefault();
    if (busy || !subject || !proofClient) return;
    const epoch = generation;
    const proof = proofClient;
    busy = true;
    verified = false;
    const otp = $("#deletion-otp").value.trim();
    const totp = $("#deletion-mfa-code").value.trim();
    $("#deletion-otp").value = "";
    $("#deletion-mfa-code").value = "";
    status("Verificando identidad…");
    render();
    try {
      if (!otpAccepted) {
        const identity = await client.auth.getUser();
        if (epoch !== generation) return;
        if (identity.error || identity.data?.user?.id !== subject) throw new Error();
        const { data, error } = await proof.auth.verifyOtp({
          email: identity.data.user.email,
          token: otp,
          type: "email",
        });
        if (epoch !== generation) return;
        if (error || !data.user?.email_confirmed_at) throw new Error();
        if (data.user.id !== subject) {
          await proof.auth.signOut({ scope: "local" });
          throw new Error();
        }
        verifiedUntil = Date.now() + 300000;
        otpAccepted = true;
        $("#deletion-email-code").hidden = true;
        $("#deletion-otp").required = false;
        expiryTimer = setTimeout(() => {
          if (epoch !== generation) return;
          activate(subject);
          status("La verificación caducó. Solicita un código nuevo.");
        }, 300000);
      }
      if (Date.now() >= verifiedUntil) throw new Error();
      const factors = await proof.auth.mfa.listFactors();
      if (epoch !== generation) return;
      if (factors.error) throw factors.error;
      factorId = factors.data.totp.find((factor) => factor.status === "verified")?.id ?? null;
      if (factorId) {
        $("#deletion-mfa").hidden = false;
        $("#deletion-mfa-code").required = true;
        if (!totp) {
          status("Introduce el código actual de tu autenticador.");
          $("#deletion-mfa-code").focus();
          return;
        }
        const result = await proof.auth.mfa.challengeAndVerify({ factorId, code: totp });
        if (epoch !== generation) return;
        if (result.error) throw result.error;
      }
      const finalIdentity = await proof.auth.getUser();
      if (epoch !== generation) return;
      if (finalIdentity.error || finalIdentity.data?.user?.id !== subject) throw new Error();
      verified = true;
      $("#deletion-reauth").hidden = true;
      status("Identidad verificada. Escribe ELIMINAR para confirmar el borrado.");
      $("#deletion-confirmation").focus();
    } catch {
      if (epoch === generation)
        status("No se pudo verificar tu identidad. Revisa el código y la sesión.");
    } finally {
      if (epoch === generation) {
        busy = false;
        render();
      }
    }
  });
  const removeAccount = async () => {
    if (!ready() || !proofClient) throw new Error();
    return proofClient.functions.invoke("delete-account", { body: { confirmation: "ELIMINAR" } });
  };
  return { ready, reset, activate, removeAccount };
}
