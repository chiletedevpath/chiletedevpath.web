import { initWorkspaceChrome } from "./workspace-chrome.js";
import { sourceTopics } from "../../data/source-topics.js";
import { getProgrammingStudyPlan } from "../../data/learning-catalog.js";
import { getLearningPaths } from "../../data/ruta.js";

export function initWorkspace(root) {
  initWorkspaceChrome(root);
  root.dataset.workspaceView = "learning-personal";
  const steps = getProgrammingStudyPlan();
  const records = new Map(steps.map((step) => [step.id, "unknown"]));
  const renderStudyPlan = () => {
    const labels = {
      unknown: "Sin consultar",
      not_started: "Sin empezar",
      in_progress: "En curso",
      completed: "Terminada",
    };
    const known = [...records.values()].every((state) => state !== "unknown");
    const completed = [...records.values()].filter((state) => state === "completed").length;
    for (const step of steps) {
      const state = records.get(step.id);
      root.querySelector(`[data-study-state="${step.id}"]`).textContent = labels[state];
      root.querySelector(`[data-study-row="${step.id}"]`).dataset.studyProgress = state;
      root.querySelector(`[data-study-row="${step.id}"] button`).textContent =
        `${state === "completed" ? "Repasar" : state === "in_progress" ? "Continuar" : step.kind === "practice" ? "Resolver" : "Estudiar"} ${step.kind === "practice" ? "práctica" : "tema"} →`;
    }
    root.querySelector("[data-study-summary]").textContent = known
      ? `${completed} de ${steps.length} actividades marcadas como terminadas.`
      : "Avance pendiente de consulta.";
    const meter = root.querySelector("[data-study-meter]");
    meter.hidden = !known;
    meter.value = completed;
    const next =
      steps.find((step) => records.get(step.id) === "in_progress") ||
      steps.find((step) => records.get(step.id) !== "completed") ||
      steps[0];
    const button = root.querySelector("[data-study-open]");
    button.dataset.studyGo = next.id;
    button.textContent = !known
      ? "Abrir módulo →"
      : completed === steps.length
        ? "Repasar módulo →"
        : completed > 0 || [...records.values()].includes("in_progress")
          ? "Continuar módulo →"
          : "Empezar módulo →";
  };
  root.addEventListener("learning:progress-state", (event) => {
    const { activityId, state } = event.detail || {};
    if (
      !records.has(activityId) ||
      !["unknown", "not_started", "in_progress", "completed"].includes(state)
    )
      return;
    records.set(activityId, state);
    renderStudyPlan();
  });
  const context = root.querySelector("#workspace-context");
  const params = new URLSearchParams(location.search);
  const requestedModule = getLearningPaths("es")
    .flatMap((path) => path.modules)
    .find((module) => module.id === params.get("modulo") && module.access === "account");
  if (requestedModule) {
    context.hidden = false;
    context.textContent =
      requestedModule.id === "programacion-basica"
        ? `${requestedModule.title} · Inicia sesión para continuar con el bloque publicado en Mi camino.`
        : `${requestedModule.title} · Requiere cuenta. Este módulo todavía no tiene materiales publicados en Mi camino.`;
  }
  const requestedTopic = sourceTopics.find((topic) => topic.id === params.get("actividad"));
  if (requestedTopic) {
    context.hidden = false;
    context.textContent = `${requestedTopic.titles.es} · Inicia sesión y abre los materiales del tema en Programación básica. El contenido original está en español.`;
  }
  if (params.get("actividad") === "fundamentos") {
    context.hidden = false;
    context.textContent =
      "Fundamentos · Del dato a una conclusión. Inicia sesión para consultar tu recorrido guardado; las notas de la práctica pública no se transfieren.";
  }
  const focusSection = (target) => {
    const heading = [...target.querySelectorAll("h2, h3")].find(
      (item) => item.getClientRects().length > 0,
    );
    if (!heading) return;
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: "instant" });
  };
  const selectTopic = (id) => {
    if (!root.querySelector(`[data-topic-select="${id}"]`)) return;
    root.querySelectorAll("[data-topic-select]").forEach((button) => {
      button.setAttribute("aria-pressed", String(button.dataset.topicSelect === id));
    });
    root.querySelectorAll("[data-topic-panel]").forEach((panel) => {
      panel.dataset.topicActive = String(panel.dataset.topicPanel === id);
    });
    root.querySelector("[data-topic-picker]").value = id;
  };
  root.querySelector("[data-topic-picker]").addEventListener("change", (event) => {
    selectTopic(event.target.value);
  });
  const navigate = (id) => {
    const target = root.querySelector(`#${id}`);
    if (!target || target.hidden) return;
    root.dataset.workspaceView = id;
    root.querySelectorAll("[data-workspace-link]").forEach((link) => {
      if (link.getAttribute("href") === `#${id}`) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    });
    focusSection(target);
  };
  root.addEventListener("learning:open-requested", () => {
    if (!requestedTopic) return;
    selectTopic(requestedTopic.id);
    navigate("workspace-materials");
    const open = root.querySelector(
      `[data-topic-panel="${requestedTopic.id}"] [data-console-open]`,
    );
    if (open && !open.disabled) open.click();
  });
  root.addEventListener(
    "click",
    (event) => {
      const button = event.target.closest("button");
      if (!button || button.disabled) return;
      if (button.matches("[data-study-overview]")) {
        navigate("learning-personal");
        return;
      }
      if (button.matches("[data-study-go]")) {
        const id = button.dataset.studyGo;
        if (!steps.some((step) => step.id === id) && !sourceTopics.some((topic) => topic.id === id))
          return;
        selectTopic(id);
        navigate("workspace-materials");
        const panel = root.querySelector(`[data-topic-panel="${id}"]`);
        panel.querySelector("[data-console-open], [data-content-open]").click();
        return;
      }
      if (button.matches("[data-topic-select]")) {
        selectTopic(button.dataset.topicSelect);
        return;
      }
      if (button.matches("[data-content-open]")) {
        selectTopic("programming-variables");
        navigate("workspace-materials");
      }
      if (button.matches("[data-console-open]")) {
        const id = button.closest("[data-activity-id]")?.dataset.activityId;
        selectTopic(id);
        navigate("workspace-materials");
      }
    },
    true,
  );
  if (requestedTopic) selectTopic(requestedTopic.id);
  new MutationObserver(() => {
    if (!root.querySelector("#access-verified").hidden) return;
    selectTopic(requestedTopic?.id || steps[0].id);
    records.forEach((_, id) => records.set(id, "unknown"));
    renderStudyPlan();
    root.querySelector(".account-danger").open = false;
  }).observe(root.querySelector("#access-verified"), {
    attributes: true,
    attributeFilter: ["hidden"],
  });
  root.querySelectorAll("[data-workspace-link]").forEach((link) => {
    link.addEventListener("click", (event) => {
      event.preventDefault();
      const target = root.querySelector(link.getAttribute("href"));
      if (target && !target.hidden) {
        navigate(target.id);
      }
    });
  });
  root.querySelector("#workspace-back").addEventListener("click", () => {
    root.querySelector("#access-practice").hidden = true;
    navigate("learning-personal");
  });
}
