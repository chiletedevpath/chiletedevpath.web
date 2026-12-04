import { getLearningCatalog } from "../../data/learning-catalog.js";

export function initGlobalProgress(root) {
  const activities = getLearningCatalog()
    .flatMap((path) => path.modules)
    .flatMap((module) => module.activities)
    .filter((activity) => activity.progress);
  const states = new Map(activities.map((activity) => [activity.id, "unknown"]));
  const labels = {
    unknown: "Sin consultar",
    not_started: "Sin empezar",
    in_progress: "En curso",
    completed: "Terminado",
  };
  const render = () => {
    const known = [...states.values()].every((state) => state !== "unknown");
    const completed = [...states.values()].filter((state) => state === "completed").length;
    root.querySelector("[data-global-summary]").textContent = known
      ? `${completed} de ${states.size} actividades terminadas.`
      : "Avance pendiente de consulta.";
    const meter = root.querySelector("[data-global-meter]");
    meter.hidden = !known;
    meter.value = completed;
    for (const item of root.querySelectorAll("[data-global-state]"))
      item.textContent = labels[states.get(item.dataset.globalState)] || labels.unknown;
  };
  root.addEventListener("learning:progress-state", (event) => {
    const { activityId, state } = event.detail || {};
    if (!states.has(activityId) || !Object.hasOwn(labels, state)) return;
    states.set(activityId, state);
    render();
  });
  new MutationObserver(() => {
    if (!root.querySelector("#access-verified").hidden) return;
    states.forEach((_, id) => states.set(id, "unknown"));
    render();
  }).observe(root.querySelector("#access-verified"), {
    attributes: true,
    attributeFilter: ["hidden"],
  });
  render();
}
