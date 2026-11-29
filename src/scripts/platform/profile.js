export function validateDisplayName(value) {
  const name = value.trim();
  const length = Array.from(name).length;
  return length >= 2 && length <= 60 && !/[\u0000-\u001f\u007f]/.test(name) ? name : null;
}

export function initProfile(client, root) {
  const $ = (selector) => root.querySelector(selector);
  let epoch = 0;
  let subject = null;
  let current = null;
  let busy = false;
  const status = (message) => {
    $("#profile-status").textContent = message;
  };
  const buttons = () => {
    $("#profile-save").disabled =
      busy ||
      !subject ||
      current === null ||
      !validateDisplayName($("#profile-name").value) ||
      $("#profile-name").value.trim() === current;
    $("#profile-reload").disabled = busy || !subject;
    $("#profile-name").disabled = busy || current === null;
  };
  const reset = () => {
    epoch++;
    subject = null;
    current = null;
    busy = false;
    $("#profile-personal").hidden = true;
    $("#profile-name").value = "";
    $("#profile-name").setCustomValidity("");
    $("#profile-greeting").textContent = "";
    $("#workspace-greeting").textContent = "Tu espacio de aprendizaje.";
    status("");
    buttons();
  };
  const accept = (row) => {
    if (
      !row ||
      row.user_id !== subject ||
      typeof row.display_name !== "string" ||
      validateDisplayName(row.display_name) !== row.display_name
    )
      throw new Error("Invalid profile");
    current = row.display_name;
    $("#profile-name").value = current;
    $("#profile-greeting").textContent = `Hola, ${current}.`;
    $("#workspace-greeting").textContent = `Hola, ${current}.`;
  };
  const reload = async () => {
    if (!subject || busy) return;
    const generation = epoch;
    busy = true;
    status("Consultando tu perfil…");
    buttons();
    try {
      const { data, error } = await client
        .from("student_profiles")
        .select("user_id,display_name")
        .eq("user_id", subject)
        .single();
      if (generation !== epoch) return;
      if (error) throw error;
      accept(data);
      status("Perfil consultado.");
    } catch {
      if (generation !== epoch) return;
      current = null;
      $("#profile-name").value = "";
      $("#profile-greeting").textContent = "";
      $("#workspace-greeting").textContent = "Tu espacio de aprendizaje.";
      status("No se pudo consultar tu perfil. Actualízalo antes de editar.");
    } finally {
      if (generation === epoch) {
        busy = false;
        buttons();
      }
    }
  };
  const activate = async () => {
    reset();
    const generation = epoch;
    const { data, error } = await client.auth.getUser();
    if (generation !== epoch || error || !data.user?.email_confirmed_at) return;
    subject = data.user.id;
    $("#profile-personal").hidden = false;
    await reload();
  };
  $("#profile-name").addEventListener("input", () => {
    $("#profile-name").setCustomValidity("");
    buttons();
  });
  $("#profile-reload").addEventListener("click", reload);
  $("#profile-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!subject || busy || current === null) return;
    const name = validateDisplayName($("#profile-name").value);
    if (!name) {
      $("#profile-name").setCustomValidity(
        "Escribe entre 2 y 60 caracteres, sin caracteres de control.",
      );
      $("#profile-name").reportValidity();
      return;
    }
    if (name === current) return;
    const generation = epoch;
    busy = true;
    status("Guardando tu nombre…");
    buttons();
    try {
      const { data, error } = await client
        .from("student_profiles")
        .update({ display_name: name })
        .eq("user_id", subject)
        .select("user_id,display_name")
        .single();
      if (generation !== epoch) return;
      if (error || data?.display_name !== name) throw new Error("Profile not confirmed");
      accept(data);
      status("Nombre guardado.");
    } catch {
      if (generation === epoch)
        status("No se confirmó el cambio. Actualiza tu perfil para comprobarlo.");
    } finally {
      if (generation === epoch) {
        busy = false;
        buttons();
      }
    }
  });
  reset();
  return { activate, reset };
}
