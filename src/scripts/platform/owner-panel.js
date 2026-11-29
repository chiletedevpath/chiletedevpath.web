import { initOwnerMetrics } from "./owner-metrics.js";

export function initOwnerPanel(client, root) {
  const metrics = initOwnerMetrics(client, root);
  const $ = (s) => root.querySelector(s);
  let generation = 0;
  let selected = null;
  let busy = false;
  const status = (text) => {
    $("#owner-status").textContent = text;
  };
  const reset = () => {
    metrics.reset();
    generation++;
    selected = null;
    $("#owner-panel").hidden = true;
    $("#owner-change").hidden = true;
    $("#owner-reason").value = "";
    $("#owner-target").textContent = "";
    $("#owner-students").replaceChildren();
    $("#owner-actions").replaceChildren();
    status("");
  };
  const load = async () => {
    const epoch = ++generation;
    selected = null;
    $("#owner-change").hidden = true;
    $("#owner-reason").value = "";
    $("#owner-students").replaceChildren();
    $("#owner-actions").replaceChildren();
    status("Consultando estudiantes…");
    const [students, actions] = await Promise.all([
      client.rpc("owner_student_directory"),
      client.rpc("owner_account_actions"),
    ]);
    if (epoch !== generation) return;
    if (
      students.error ||
      actions.error ||
      !Array.isArray(students.data) ||
      !Array.isArray(actions.data)
    ) {
      status("No se pudo consultar el panel. Comprueba permisos, conexión y migración.");
      return;
    }
    for (const student of students.data) {
      if (!["active", "suspended"].includes(student.state)) continue;
      const item = document.createElement("li");
      const label = document.createElement("p");
      label.textContent = `${student.display_name} · ${student.email} · ${student.state === "active" ? "Activa" : "Suspendida"}`;
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = student.state === "active" ? "Suspender" : "Reactivar";
      button.addEventListener("click", () => {
        if (busy) return;
        selected = student;
        $("#owner-target").textContent = `${button.textContent}: ${student.display_name}`;
        $("#owner-reason").value = "";
        $("#owner-change").hidden = false;
        $("#owner-reason").focus();
      });
      item.append(label, button);
      $("#owner-students").append(item);
    }
    for (const action of actions.data) {
      const item = document.createElement("li");
      item.textContent = `${action.created_at} · ${action.target_id} · ${action.previous_state} → ${action.new_state} · ${action.reason}`;
      $("#owner-actions").append(item);
    }
    status(
      `${students.data.length} cuentas consultadas. ${actions.data.length} acciones recientes.`,
    );
  };
  const activate = async () => {
    $("#owner-panel").hidden = false;
    try {
      await Promise.all([load(), metrics.activate()]);
    } catch {
      status("No se pudo consultar el panel.");
    }
  };
  $("#owner-reload").addEventListener("click", () => {
    if (!busy) activate();
  });
  $("#owner-cancel").addEventListener("click", () => {
    if (busy) return;
    selected = null;
    $("#owner-change").hidden = true;
    $("#owner-reason").value = "";
  });
  $("#owner-change").addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!selected || busy) return;
    const reason = $("#owner-reason").value.trim();
    if (
      [...reason].length < 10 ||
      [...reason].length > 300 ||
      /[\u0000-\u001f\u007f]/.test(reason)
    ) {
      status("Escribe un motivo de 10 a 300 caracteres, sin saltos de línea.");
      return;
    }
    busy = true;
    const epoch = generation;
    $("#owner-change button[type=submit]").disabled = true;
    status("Solicitando cambio…");
    try {
      const { error } = await client.rpc("owner_set_student_state", {
        target_user_id: selected.user_id,
        expected_state: selected.state,
        new_state: selected.state === "active" ? "suspended" : "active",
        change_reason: reason,
      });
      if (epoch !== generation) return;
      if (error) {
        status("No se confirmó el cambio. Actualiza el listado antes de reintentar.");
        return;
      }
      await Promise.all([load(), metrics.activate()]);
      if (epoch + 1 === generation)
        status(
          "Cambio confirmado por la base de datos. Listado actualizado si la consulta fue posible.",
        );
    } catch {
      if (epoch === generation)
        status("No se confirmó el cambio. Consulta el estado antes de reintentar.");
    } finally {
      busy = false;
      $("#owner-change button[type=submit]").disabled = false;
    }
  });
  return { activate, reset };
}
