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
    heading.focus();
    heading.scrollIntoView({ behavior: "instant", block: "start" });
  };
  root.querySelectorAll("[data-workspace-link]").forEach((link) => {
    link.addEventListener("click", (event) => {
      event.preventDefault();
      const target = root.querySelector(link.getAttribute("href"));
      if (target && !target.hidden) {
        root.dataset.workspaceView = target.id;
        root
          .querySelectorAll("[data-workspace-link]")
          .forEach((item) => item.removeAttribute("aria-current"));
        link.setAttribute("aria-current", "location");
        focusSection(target);
      }
    });
  });
  root.querySelector("#workspace-back").addEventListener("click", () => {
    root.dataset.workspaceView = "learning-personal";
    root.querySelector("#access-practice").hidden = true;
    focusSection(root.querySelector("#learning-personal"));
  });
}
