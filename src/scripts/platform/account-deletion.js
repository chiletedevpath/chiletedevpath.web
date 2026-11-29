export function initAccountDeletion(client, root, onDeleted) {
  const $ = (s) => root.querySelector(s);
  let generation = 0;
  let busy = false;
  const reset = () => {
    generation++;
    $("#account-deletion").hidden = true;
    $("#deletion-confirmation").value = "";
    $("#deletion-status").textContent = "";
  };
  const activate = async () => {
    const epoch = ++generation;
    const { data, error } = await client.rpc("can_delete_own_account");
    if (epoch === generation) $("#account-deletion").hidden = !!error || data !== true;
  };
  $("#deletion-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    if (busy || $("#deletion-confirmation").value !== "ELIMINAR") return;
    busy = true;
    const epoch = generation;
    const button = $("#deletion-form button");
    button.disabled = true;
    $("#deletion-status").textContent = "Solicitando eliminación…";
    try {
      const { data, error } = await client.functions.invoke("delete-account", {
        body: { confirmation: "ELIMINAR" },
      });
      if (epoch !== generation) return;
      if (!error && data?.code === "DELETED") {
        await onDeleted();
        return;
      }
      $("#deletion-status").textContent =
        "Eliminación no confirmada. Vuelve a iniciar sesión con contraseña y MFA antes de reintentar. Si persiste, contacta al propietario.";
    } catch {
      if (epoch === generation)
        $("#deletion-status").textContent =
          "No se confirmó la eliminación. Comprueba el acceso antes de repetir.";
    } finally {
      busy = false;
      button.disabled = false;
    }
  });
  return { activate, reset };
}
