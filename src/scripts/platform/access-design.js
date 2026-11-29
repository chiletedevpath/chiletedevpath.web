export function initAccessDesign() {
  const $ = (selector) => document.querySelector(selector);
  const tabs = [...document.querySelectorAll('[role="tab"]')];
  const panels = ["login", "register", "recovery", "feedback"];
  function show(mode, focus = false) {
    document.querySelectorAll('input[type="password"], [data-reveal]').forEach((element) => {
      if (element instanceof HTMLInputElement) {
        element.value = "";
        element.type = "password";
      } else {
        element.textContent = "Mostrar";
        element.setAttribute("aria-pressed", "false");
        element.setAttribute("aria-label", "Mostrar contraseña");
      }
    });
    for (const name of panels) $(`#design-${name}`).hidden = name !== mode;
    tabs.forEach((tab, index) => {
      const active = mode === (index ? "register" : "login");
      tab.setAttribute("aria-selected", String(active));
      tab.tabIndex = active ? 0 : -1;
    });
    $(".entry-tabs").hidden = !["login", "register"].includes(mode);
    $("#entry-title").textContent = {
      login: "Qué bueno verte de nuevo.",
      register: "Haz tuyo este camino.",
      recovery: "Recupera tu acceso.",
      feedback: "Un paso más.",
    }[mode];
    $("#entry-description").textContent = {
      login: "Entra a tu espacio y retoma tu camino.",
      register: "Un espacio personal para continuar aprendiendo.",
      recovery: "Te ayudamos a volver a tu espacio.",
      feedback: "Vista previa del estado de confirmación.",
    }[mode];
    $("#design-status").textContent = "";
    if (focus) $("#entry-title").focus();
  }
  tabs.forEach((tab, index) =>
    tab.addEventListener("click", () => show(index ? "register" : "login")),
  );
  $(".entry-tabs").addEventListener("keydown", (event) => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const index =
      event.key === "Home"
        ? 0
        : event.key === "End"
          ? 1
          : tabs[0].getAttribute("aria-selected") === "true"
            ? 1
            : 0;
    show(index ? "register" : "login");
    tabs[index].focus();
  });
  document.querySelectorAll("[data-reveal]").forEach((button) =>
    button.addEventListener("click", () => {
      const input = document.getElementById(button.dataset.reveal);
      const visible = input.type === "password";
      input.type = visible ? "text" : "password";
      button.textContent = visible ? "Ocultar" : "Mostrar";
      button.setAttribute("aria-pressed", String(visible));
      button.setAttribute("aria-label", visible ? "Ocultar contraseña" : "Mostrar contraseña");
    }),
  );
  $("[data-design-recovery]").addEventListener("click", (event) => {
    event.preventDefault();
    show("recovery", true);
  });
  document
    .querySelectorAll("[data-design-back]")
    .forEach((button) => button.addEventListener("click", () => show("login", true)));
  document.querySelectorAll("[data-design-form]").forEach((form) =>
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const mode = form.dataset.designForm;
      form.reset();
      if (mode === "login") {
        show("login");
        $("#design-status").textContent =
          "Vista de diseño: no se inició ninguna sesión. El acceso real se probará por separado.";
      } else show("feedback", true);
    }),
  );
  window.addEventListener("pagehide", () =>
    document.querySelectorAll("form").forEach((form) => form.reset()),
  );
}
