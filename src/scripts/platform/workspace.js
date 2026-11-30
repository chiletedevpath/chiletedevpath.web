import { initWorkspaceChrome } from "./workspace-chrome.js";
import { sourceTopics } from "../../data/source-topics.js";

export function initWorkspace(root) {
  initWorkspaceChrome(root);
  root.dataset.workspaceView = "learning-personal";
  const context = root.querySelector("#workspace-context");
  const params = new URLSearchParams(location.search);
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
  root.addEventListener(
    "click",
    (event) => {
      const button = event.target.closest("button");
      if (!button || button.disabled) return;
      if (button.matches("[data-topic-select]")) {
        selectTopic(button.dataset.topicSelect);
        return;
      }
      if (button.matches("[data-continue-open], [data-content-open]")) {
        selectTopic("programming-variables");
        navigate("workspace-materials");
      }
      if (button.matches("[data-continue-console-open], [data-console-open]")) {
        const id =
          button.closest("[data-continue-source]")?.dataset.continueSource ||
          button.closest("[data-activity-id]")?.dataset.activityId;
        selectTopic(id);
        navigate("workspace-materials");
      }
    },
    true,
  );
  if (requestedTopic) selectTopic(requestedTopic.id);
  new MutationObserver(() => {
    if (!root.querySelector("#access-verified").hidden) return;
    selectTopic(requestedTopic?.id || "programming-variables");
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
