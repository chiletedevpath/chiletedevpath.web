export function initAccountPreview(root) {
  const show = (name) => {
    root.querySelectorAll("[data-screen]").forEach((screen) => {
      screen.hidden = screen.dataset.screen !== name;
    });
    root.querySelectorAll("[data-view]").forEach((button) => {
      if (button.dataset.view === name) button.setAttribute("aria-current", "page");
      else button.removeAttribute("aria-current");
    });
    const heading = root.querySelector(`[data-screen="${name}"] h1`);
    heading.tabIndex = -1;
    heading.focus();
    window.scrollTo({ top: 0, behavior: "instant" });
  };
  root
    .querySelectorAll("[data-view]")
    .forEach((button) => button.addEventListener("click", () => show(button.dataset.view)));
  root.querySelector("#preview-profile").addEventListener("submit", (event) => {
    event.preventDefault();
    const name = root.querySelector("#preview-name").value.trim();
    if ([...name].length < 2 || /[\u0000-\u001f\u007f]/.test(name)) return;
    root.querySelector("[data-preview-name]").textContent = name;
    root.querySelector("#preview-profile-status").textContent =
      "Nombre actualizado en esta vista. No se guardó en una cuenta.";
  });
  const search = root.querySelector("#preview-student-search");
  search?.addEventListener("input", () => {
    const query = search.value.toLocaleLowerCase("es").trim();
    root.querySelectorAll("[data-student]").forEach((row) => {
      row.hidden = !row.dataset.student.includes(query);
    });
  });
  root.querySelectorAll("[data-preview-suspend]").forEach((button) =>
    button.addEventListener("click", () => {
      const row = button.closest("[data-student]");
      const state = row.querySelector("[data-student-state]");
      const suspend = state.textContent === "Activa";
      state.textContent = suspend ? "Suspendida" : "Activa";
      button.textContent = suspend ? "Reactivar" : "Suspender";
      const entry = document.createElement("li");
      entry.textContent = `${row.querySelector("strong").textContent}: ${suspend ? "suspensión" : "reactivación"} de ejemplo.`;
      root.querySelector("#preview-action-log").prepend(entry);
      root.querySelector("#preview-admin-status").textContent =
        "Cambio solo visual. No se modificó ninguna cuenta real.";
    }),
  );
}
