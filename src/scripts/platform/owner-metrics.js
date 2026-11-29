const keys = [
  "confirmed_students",
  "active_students",
  "suspended_students",
  "students_with_progress",
  "students_updated_30d",
  "started_records",
  "completed_records",
];

export function validMetrics(value) {
  return (
    value &&
    keys.every((key) => Number.isSafeInteger(value[key]) && value[key] >= 0) &&
    value.active_students + value.suspended_students === value.confirmed_students &&
    value.students_updated_30d <= value.students_with_progress &&
    value.students_with_progress <= value.confirmed_students &&
    value.students_with_progress <= value.started_records &&
    value.completed_records <= value.started_records &&
    typeof value.snapshot_at === "string" &&
    Number.isFinite(Date.parse(value.snapshot_at))
  );
}

export function initOwnerMetrics(client, root) {
  const $ = (selector) => root.querySelector(selector);
  let generation = 0;
  const clear = () => {
    $("#owner-metrics-values").hidden = true;
    root.querySelectorAll("[data-metric]").forEach((node) => {
      node.textContent = "";
    });
  };
  const reset = () => {
    generation++;
    clear();
    $("#owner-metrics-status").textContent = "";
    $("#owner-metrics-reload").disabled = false;
  };
  const activate = async () => {
    const epoch = ++generation;
    clear();
    $("#owner-metrics-reload").disabled = true;
    $("#owner-metrics-status").textContent = "Consultando métricas…";
    try {
      const { data, error } = await client.rpc("owner_learning_metrics");
      if (epoch !== generation) return;
      if (error || !validMetrics(data)) {
        $("#owner-metrics-status").textContent =
          "No se pudieron consultar las métricas. No se muestran ceros estimados.";
        return;
      }
      for (const key of keys)
        $(`[data-metric="${key}"]`).textContent = new Intl.NumberFormat("es-PE").format(data[key]);
      $("#owner-metrics-values").hidden = false;
      $("#owner-metrics-status").textContent =
        `Consulta: ${new Intl.DateTimeFormat("es-PE", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Lima" }).format(new Date(data.snapshot_at))} · hora de Perú.`;
    } catch {
      if (epoch === generation)
        $("#owner-metrics-status").textContent =
          "No se pudieron consultar las métricas. Comprueba la conexión.";
    } finally {
      if (epoch === generation) $("#owner-metrics-reload").disabled = false;
    }
  };
  $("#owner-metrics-reload").addEventListener("click", activate);
  return { activate, reset };
}
