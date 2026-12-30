import { registerStudent } from "./registration-client.js";

export function initAccessInterface(root) {
  if (root.dataset.candidate === "true") return;
  const $ = (selector) => root.querySelector(selector);
  const loginTab = $("#login-tab");
  const registrationTab = $("#registration-tab");
  const form = $("#registration-form");
  let busy = false;
  let epoch = 0;
  let nextAttempt = 0;
  const clearSecrets = () => {
    $("#access-password").value = "";
    $("#access-password").type = "password";
    const reveal = $("[data-access-reveal]");
    if (reveal) {
      reveal.textContent = "Mostrar";
      reveal.setAttribute("aria-label", "Mostrar contraseña");
      reveal.setAttribute("aria-pressed", "false");
    }
    $("#registration-password").value = "";
    $("#registration-confirm").value = "";
  };
  const select = (register, focus = false) => {
    if (busy) return;
    clearSecrets();
    $("#login-panel").hidden = register;
    $("#registration-panel").hidden = !register;
    $("#access-status").hidden = register;
    $(".access-intro").hidden = register;
    if ($("#access-entry-title")) {
      $("#access-entry-title").textContent = register ? "Crear mi cuenta." : "Iniciar sesión.";
      $("#access-entry-description").textContent = register
        ? "Guarda tu avance con una cuenta."
        : "Consulta tus materiales y continúa tus prácticas.";
    }
    loginTab.setAttribute("aria-selected", String(!register));
    registrationTab.setAttribute("aria-selected", String(register));
    loginTab.tabIndex = register ? -1 : 0;
    registrationTab.tabIndex = register ? 0 : -1;
    if (focus) (register ? registrationTab : loginTab).focus();
  };
  loginTab.addEventListener("click", () => select(false));
  registrationTab.addEventListener("click", () => select(true));
  $("[data-access-reveal]")?.addEventListener("click", (event) => {
    const input = $("#access-password");
    const visible = input.type === "password";
    input.type = visible ? "text" : "password";
    const button = event.currentTarget;
    button.textContent = visible ? "Ocultar" : "Mostrar";
    button.setAttribute("aria-label", visible ? "Ocultar contraseña" : "Mostrar contraseña");
    button.setAttribute("aria-pressed", String(visible));
  });
  $("#access-mode").addEventListener("keydown", (event) => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    select(
      event.key === "End" ||
        (event.key !== "Home" && loginTab.getAttribute("aria-selected") === "true"),
      true,
    );
  });
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const password = $("#registration-password");
    const confirmation = $("#registration-confirm");
    const name = $("#registration-name").value.trim();
    $("#registration-status").textContent = "";
    if (busy) return;
    if (Date.now() < nextAttempt) {
      $("#registration-status").textContent =
        "Espera un minuto antes de volver a enviar el registro.";
      return;
    }
    if ([...name].length < 2 || /[\u0000-\u001f\u007f]/.test(name)) {
      $("#registration-status").textContent =
        "Escribe un nombre de al menos dos caracteres, sin saltos de línea.";
      $("#registration-name").focus();
      return;
    }
    if (password.value !== confirmation.value) {
      $("#registration-status").textContent = "Las contraseñas no coinciden.";
      confirmation.focus();
      return;
    }
    if ([...password.value].length < 12 || [...password.value].length > 128) return;
    busy = true;
    const generation = epoch;
    const button = form.querySelector('button[type="submit"]');
    button.disabled = true;
    nextAttempt = Date.now() + 60000;
    const credentials = {
      name,
      email: $("#registration-email").value.trim(),
      password: password.value,
    };
    clearSecrets();
    $("#registration-status").textContent = "Enviando la solicitud de registro…";
    let result;
    try {
      result = await registerStudent(root, credentials);
    } catch {
      result = "unavailable";
    } finally {
      credentials.password = "";
      busy = false;
      button.disabled = false;
    }
    if (generation !== epoch) return;
    if (result !== "pending") {
      const messages = {
        closed: "El registro de pruebas todavía está cerrado. Puedes continuar sin cuenta.",
        limited: "Hay demasiados intentos. Espera antes de volver a solicitar el registro.",
        email: "El servicio de correo no admite esta dirección. No se confirmó el envío.",
        mail: "El servicio de correo no pudo enviar la confirmación. No vuelvas a registrarte todavía; debemos revisar el envío.",
        gate: "No se pudo completar el registro: el control de altas rechazó o no completó la solicitud. No se confirmó ningún envío.",
        configuration:
          "La configuración de confirmación necesita revisión. No se abrió una sesión de aprendizaje.",
        unavailable:
          "No se pudo completar el registro. Revisa tus datos o inténtalo más tarde; no se confirma ninguna cuenta.",
      };
      $("#registration-status").textContent = messages[result];
      return;
    }
    form.reset();
    form.hidden = true;
    $("#registration-result").hidden = false;
    const heading = $("#registration-result h2");
    heading.tabIndex = -1;
    heading.focus();
  });
  $("#registration-again").addEventListener("click", () => {
    $("#registration-result").hidden = true;
    form.hidden = false;
    $("#registration-name").focus();
  });
  window.addEventListener("pagehide", () => {
    epoch++;
    clearSecrets();
    form.reset();
  });
  select(new URLSearchParams(location.search).get("modo") === "registro");
}
