import { initContentProgress } from "./content-progress.js";
import { initConsoleTopic } from "./console-topic.js";
export function initProtectedContent(client, root) {
  const panel = root.querySelector("[data-protected-practice]");
  const consoleTopic = initConsoleTopic(client, root, panel);
  const $ = (name) => panel.querySelector(`[data-content-${name}]`);
  const continuation = root.querySelector("[data-continue-practice]");
  const continueButton = continuation.querySelector("[data-continue-open]");
  const progress = initContentProgress(client, panel, (record) => {
    continuation.hidden = !record;
    continuation.querySelector("[data-continue-record]").textContent = !record
      ? ""
      : record.state === "completed"
        ? "Práctica terminada, declarada por ti."
        : "En curso · Lectura del ejemplo.";
    continueButton.textContent =
      record?.state === "completed" ? "Repasar práctica →" : "Continuar práctica →";
    continueButton.disabled = !record;
  });
  continueButton.addEventListener("click", () => {
    if (!active || continueButton.disabled) return;
    panel.scrollIntoView({ behavior: "instant", block: "start" });
    $("open").click();
  });
  let epoch = 0;
  let active = false;
  let subject = null;
  let controller;
  const clear = () => {
    $("body").hidden = true;
    for (const name of ["title", "objective", "code", "questions", "explanation", "reporting"])
      $(name).replaceChildren();
    panel.querySelector("details").open = false;
  };
  const reset = () => {
    consoleTopic.reset();
    progress.reset();
    epoch++;
    controller?.abort();
    active = false;
    subject = null;
    panel.hidden = true;
    $("status").textContent = "";
    $("open").disabled = true;
    clear();
  };
  const activate = async () => {
    reset();
    const generation = epoch;
    const { data, error } = await client.auth.getUser();
    if (generation !== epoch || error || !data.user?.email_confirmed_at) return;
    active = true;
    subject = data.user.id;
    panel.hidden = false;
    $("open").disabled = false;
    await progress.activate(subject);
    if (generation !== epoch) return;
    await consoleTopic.activate(subject);
  };
  $("open").addEventListener("click", async () => {
    if (!active) return;
    const generation = epoch;
    const owner = subject;
    controller?.abort();
    controller = new AbortController();
    clear();
    $("open").disabled = true;
    $("status").textContent = "Consultando la práctica…";
    try {
      const { data, error } = await client.auth.getSession();
      if (generation !== epoch) return;
      if (error || data.session?.user.id !== owner || !data.session?.access_token)
        throw new Error();
      const url = new URL("/functions/v1/learning-content", root.dataset.url);
      url.search = new URLSearchParams({
        activity: "programming-variables",
        version: "1",
        lang: "es",
      });
      const response = await fetch(url, {
        headers: { apikey: root.dataset.key, Authorization: `Bearer ${data.session.access_token}` },
        cache: "no-store",
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(15000)]),
      });
      if (!response.ok) throw new Error();
      const row = await response.json();
      if (generation !== epoch) return;
      const body = row.body;
      if (
        row.activity_id !== "programming-variables" ||
        row.version !== 1 ||
        row.language !== "es" ||
        row.module_id !== "programacion-basica" ||
        !body ||
        !["title", "objective", "code", "explanation", "reporting"].every(
          (name) => typeof body[name] === "string",
        ) ||
        !Array.isArray(body.questions) ||
        !body.questions.every((question) => typeof question === "string")
      )
        throw new Error();
      for (const name of ["title", "objective", "code", "explanation", "reporting"])
        $(name).textContent = body[name];
      for (const question of body.questions) {
        const item = document.createElement("li");
        item.textContent = question;
        $("questions").append(item);
      }
      $("body").hidden = false;
      $("title").tabIndex = -1;
      $("title").focus({ preventScroll: true });
      $("status").textContent =
        "Práctica cargada para tu sesión. El avance solo se registra cuando lo guardas.";
    } catch {
      if (generation === epoch) {
        clear();
        $("status").textContent =
          "La práctica no está disponible. Puede faltar habilitar el servicio de pruebas o renovar tu acceso. No se cargó contenido.";
      }
    } finally {
      if (generation === epoch) $("open").disabled = !active;
    }
  });
  reset();
  return { activate, reset };
}
