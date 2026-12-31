import { initDeletionReauth } from "./deletion-reauth.js";

export function initAccountDeletion(client, root, onDeleted) {
  const $ = (s) => root.querySelector(s);
  const candidate = root.dataset?.candidate === "true";
  let generation = 0;
  let busy = false;
  let subject = null;
  let reauth = null;
  const buttons = () => {
    $("#deletion-form button").disabled =
      busy || (candidate && (!reauth?.ready() || $("#deletion-confirmation").value !== "ELIMINAR"));
  };
  if (candidate) reauth = initDeletionReauth(client, root, buttons);
  const reset = () => {
    generation++;
    busy = false;
    subject = null;
    reauth?.reset();
    $("#account-deletion").hidden = true;
    $("#deletion-confirmation").value = "";
    $("#deletion-status").textContent = "";
    buttons();
  };
  const activate = async () => {
    reset();
    const epoch = generation;
    const { data, error } = await client.rpc("can_delete_own_account");
    if (epoch !== generation || error || data !== true) return;
    if (candidate) {
      const identity = await client.auth.getUser();
      if (epoch !== generation || identity.error || !identity.data?.user?.email_confirmed_at)
        return;
      subject = identity.data.user.id;
      reauth.activate(subject);
    }
    $("#account-deletion").hidden = false;
  };
  $("#deletion-confirmation").addEventListener("input", buttons);
  $("#deletion-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    if (busy || $("#deletion-confirmation").value !== "ELIMINAR" || (candidate && !reauth.ready()))
      return;
    busy = true;
    const epoch = generation;
    const button = $("#deletion-form button");
    button.disabled = true;
    $("#deletion-status").textContent = "Solicitando eliminación…";
    try {
      if (candidate) {
        const identity = await client.auth.getUser();
        if (epoch !== generation) return;
        if (identity.error || identity.data?.user?.id !== subject || !reauth.ready())
          throw new Error();
      }
      const { data, error } = candidate
        ? await reauth.removeAccount()
        : await client.functions.invoke("delete-account", { body: { confirmation: "ELIMINAR" } });
      if (epoch !== generation) return;
      if (!error && data?.code === "DELETED") {
        await onDeleted();
        return;
      }
      reauth?.activate(subject);
      $("#deletion-status").textContent = candidate
        ? "Eliminación no confirmada. Verifica tu identidad con un código nuevo antes de reintentar."
        : "Eliminación no confirmada. Vuelve a iniciar sesión con contraseña y MFA antes de reintentar. Si persiste, contacta al propietario.";
    } catch {
      if (epoch === generation) {
        reauth?.activate(subject);
        $("#deletion-status").textContent =
          "No se confirmó la eliminación. Comprueba el acceso antes de repetir.";
      }
    } finally {
      if (epoch === generation) {
        busy = false;
        buttons();
      }
    }
  });
  return { activate, reset };
}
