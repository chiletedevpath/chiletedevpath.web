import { validAge, evaluateAge, traceAge } from "./decision-engine.js";

export function initDecision(root) {
  if (root.dataset.initialized) return;
  root.dataset.initialized = "true";
  const $ = (selector) => root.querySelector(selector);
  const all = (selector) => root.querySelectorAll(selector);
  const en = root.dataset.lang === "en";
  const t = (es, english) => (en ? english : es);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const state = { age: 20, prediction: null, step: -1, timer: null, contrast: 17 };
  const write = (selector, value) => {
    $(selector).textContent = value;
  };
  const output = (result) =>
    result.allowed
      ? t("Acceso permitido", "Access allowed")
      : t("Acceso restringido", "Access restricted");
  const pending = t("Condición pendiente", "Condition pending");
  const boundary = t("Probar el límite: 18", "Test the boundary: 18");
  const phase = (name) =>
    all("[data-stage]").forEach((item) => {
      if (item.dataset.stage === name) item.setAttribute("aria-current", "step");
      else item.removeAttribute("aria-current");
    });
  const animate = (element, frames, duration = 300) => {
    if (!reduced.matches) element.animate(frames, { duration, easing: "cubic-bezier(.2,.8,.2,1)" });
  };
  const stop = () => {
    clearTimeout(state.timer);
    state.timer = null;
    write("#play", "▶");
    $("#play").setAttribute("aria-label", t("Reproducir automáticamente", "Play automatically"));
  };
  const clearTrace = () =>
    all(".trace .active, .trace .visited, .trace .chosen, .code .active, .code .skipped").forEach(
      (item) => item.classList.remove("active", "visited", "chosen", "skipped"),
    );
  const resetPrediction = () => {
    stop();
    state.step = -1;
    state.prediction = null;
    phase("predict");
    clearTrace();
    all("[name=prediction]").forEach((input) => {
      input.checked = false;
    });
    $("#prediction").hidden = false;
    $("#prediction-record").hidden = true;
    $("#begin").hidden = false;
    $("#begin").disabled = true;
    $("#new-prediction").hidden = true;
    for (const id of ["next", "play", "reset"]) $(`#${id}`).disabled = true;
    for (const id of ["after-run", "comparison", "reflection"]) $(`#${id}`).hidden = true;
    write("#boundary", boundary);
    $("#explanation").value = "";
    $("#explanation").setCustomValidity("");
    write("#reflection-status", "");
    $("#progress").value = 0;
    write("#step-label", t("Sin ejecutar", "Not run"));
    write("#read-value", "—");
    write("#memory-value", t("sin definir", "undefined"));
    write("#memory-type", "—");
    write("#condition-result", pending);
    write(
      "#status",
      t(
        "Primero, elige qué crees que ocurrirá. El algoritmo aún no se ha ejecutado.",
        "First, choose what you think will happen. The algorithm has not run yet.",
      ),
    );
  };
  const updateAge = (value, source) => {
    resetPrediction();
    if (!validAge(value)) {
      $("#age-number").setAttribute("aria-invalid", "true");
      write(
        "#age-error",
        t("Usa un número entero de 0 a 120.", "Use a whole number from 0 to 120."),
      );
      return;
    }
    state.age = Number(value);
    state.contrast = state.age >= 18 ? 17 : 20;
    $("#age-number").removeAttribute("aria-invalid");
    write("#age-error", "");
    if (source !== "number") $("#age-number").value = state.age;
    if (source !== "range") $("#age-range").value = state.age;
  };
  const stepMessage = (key, result) =>
    ({
      start: t(
        "Inicio. La variable todavía no tiene tipo ni valor.",
        "Start. The variable has no type or value yet.",
      ),
      define: t(
        "Definir reserva una variable de tipo Entero. Todavía no se ha leído la entrada.",
        "Definir declares an integer variable. The input has not been read yet.",
      ),
      read: t(
        `Leer asigna ${state.age} a edad. Ese valor ya está disponible para evaluar la condición.`,
        `Leer assigns ${state.age} to edad. That value is now available to evaluate the condition.`,
      ),
      condition: t(
        `${state.age} >= 18 es ${result.allowed ? "verdadero" : "falso"}. Corresponde la rama ${result.allowed ? "Sí" : "No"}.`,
        `${state.age} >= 18 is ${result.allowed ? "true" : "false"}. Follow the ${result.allowed ? "Yes" : "No"} branch.`,
      ),
      output: t(
        `Escribir produce «${output(result)}». La otra rama no se ejecuta.`,
        `Escribir outputs “${output(result)}”. The other branch does not run.`,
      ),
      end: t(
        "Fin del algoritmo. Cambiar la entrada puede cambiar el recorrido; la regla sigue siendo la misma.",
        "End of the algorithm. Changing the input may change the path; the rule stays the same.",
      ),
    })[key];
  const renderStep = () => {
    const trace = traceAge(state.age);
    const step = trace[state.step];
    const result = evaluateAge(state.age);
    clearTrace();
    $(`[data-line="${step.line}"]`).classList.add("active");
    trace
      .slice(0, state.step)
      .forEach((item) => $(`[data-node="${item.node}"]`).classList.add("visited"));
    const node = $(`[data-node="${step.node}"]`);
    node.classList.add("active");
    if (state.step >= 2) $("[data-edge=read]").classList.add("visited");
    if (state.step >= 3) {
      $("[data-edge=condition]").classList.add("visited");
      write(
        "#condition-result",
        `${state.age} ≥ 18 · ${result.allowed ? t("Verdadero", "True") : t("Falso", "False")}`,
      );
      $(`[data-branch="${result.branch}"]`).classList.add("chosen");
      $(`[data-line="${result.allowed ? 7 : 5}"]`).classList.add("skipped");
    } else write("#condition-result", pending);
    write("#read-value", state.step >= 2 ? state.age : "—");
    write(
      "#memory-value",
      state.step === 0
        ? t("sin definir", "undefined")
        : state.step === 1
          ? t("sin valor", "no value")
          : step.value,
    );
    write("#memory-type", state.step >= 1 ? t("Entero", "Integer") : "—");
    write("#step-label", `${t("Paso", "Step")} ${state.step + 1} / ${trace.length}`);
    $("#progress").value = state.step;
    write("#status", stepMessage(step.message, result));
    animate(node, [{ transform: "scale(.97)" }, { transform: "scale(1)" }], 240);
    $("#next").disabled = state.step === 5;
    $("#play").disabled = state.step === 5;
    $("#after-run").hidden = state.step !== 5;
    if (state.step === 5) {
      stop();
      write(
        "#prediction-result",
        state.prediction === result.branch
          ? t(
              "Tu predicción coincide con la salida. Ahora comprueba el límite.",
              "Your prediction matches the output. Now check the boundary.",
            )
          : t(
              "La salida difiere de tu predicción. Revisa la condición y compara las entradas.",
              "The output differs from your prediction. Review the condition and compare inputs.",
            ),
      );
    }
  };
  const next = () => {
    if (state.step >= 0 && state.step < 5) {
      state.step++;
      renderStep();
    }
  };
  $("#age-range").addEventListener("input", (event) => updateAge(event.target.value, "range"));
  $("#age-number").addEventListener("input", (event) => updateAge(event.target.value, "number"));
  all("[name=prediction]").forEach((input) =>
    input.addEventListener("change", () => {
      if (!validAge($("#age-number").value)) return;
      state.prediction = input.value;
      $("#begin").disabled = false;
    }),
  );
  $("#begin").addEventListener("click", () => {
    if (!state.prediction || !validAge($("#age-number").value)) return;
    phase("execute");
    $("#prediction").hidden = true;
    $("#begin").hidden = true;
    $("#new-prediction").hidden = false;
    $("#prediction-record").hidden = false;
    write(
      "#prediction-record",
      `${t("Tu predicción", "Your prediction")}: ${output({ allowed: state.prediction === "allow" })}.`,
    );
    for (const id of ["next", "play", "reset"]) $(`#${id}`).disabled = false;
    state.step = 0;
    renderStep();
    $("#next").focus({ preventScroll: true });
  });
  $("#next").addEventListener("click", () => {
    stop();
    next();
  });
  $("#reset").addEventListener("click", () => {
    stop();
    phase("execute");
    state.step = 0;
    $("#comparison").hidden = true;
    $("#reflection").hidden = true;
    renderStep();
  });
  $("#new-prediction").addEventListener("click", () => {
    resetPrediction();
    $("#age-number").focus();
  });
  $("#play").addEventListener("click", () => {
    if (state.timer) {
      stop();
      return;
    }
    const tick = () => {
      next();
      if (state.step < 5) state.timer = setTimeout(tick, 1600);
      else stop();
    };
    write("#play", "Ⅱ");
    $("#play").setAttribute("aria-label", t("Pausar ejecución", "Pause execution"));
    state.timer = setTimeout(tick, 600);
  });
  const compare = () => {
    phase("compare");
    $("#comparison").hidden = false;
    for (const [id, age] of [
      ["a", state.age],
      ["b", state.contrast],
    ]) {
      const result = evaluateAge(age);
      write(`#case-${id}-age`, age);
      write(`#case-${id}-condition`, `${age} ≥ 18`);
      write(`#case-${id}-branch`, result.allowed ? t("Sí", "Yes") : "No");
      write(`#case-${id}-output`, output(result));
      $(`#case-${id}-output`).dataset.branch = result.branch;
    }
    write(
      "#comparison-insight",
      evaluateAge(state.age).branch === evaluateAge(state.contrast).branch
        ? t(
            "Las entradas son diferentes, pero ambas cumplen la misma condición. Por eso el recorrido coincide.",
            "The inputs differ, but both satisfy the same condition. That is why their paths match.",
          )
        : t(
            "El recorrido coincide hasta la comparación. El valor de verdad cambia y cada entrada toma una rama distinta.",
            "The paths match until the comparison. The truth value changes, so each input takes a different branch.",
          ),
    );
  };
  const show = (element) => {
    animate(element, [
      { opacity: 0, transform: "translateY(10px)" },
      { opacity: 1, transform: "translateY(0)" },
    ]);
    element.scrollIntoView({ behavior: reduced.matches ? "instant" : "smooth", block: "start" });
  };
  $("#open-compare").addEventListener("click", () => {
    compare();
    show($("#comparison"));
    $("#boundary").focus({ preventScroll: true });
  });
  $("#boundary").addEventListener("click", () => {
    state.contrast = state.contrast === 18 ? 17 : 18;
    compare();
    write(
      "#boundary",
      state.contrast === 18 ? t("Contrastar con 17", "Compare with 17") : boundary,
    );
  });
  $("#open-explain").addEventListener("click", () => {
    phase("explain");
    $("#reflection").hidden = false;
    show($("#reflection"));
    $("#explanation").focus({ preventScroll: true });
  });
  $("#reflection-form").addEventListener("submit", (event) => {
    event.preventDefault();
    if ($("#explanation").value.trim().length < 20) {
      $("#explanation").setCustomValidity(
        t(
          "Escribe al menos 20 caracteres para registrar tu reflexión. Su contenido no se evalúa automáticamente.",
          "Write at least 20 characters to record your reflection. Its content is not automatically assessed.",
        ),
      );
      $("#explanation").reportValidity();
      return;
    }
    write(
      "#reflection-status",
      t(
        "Recorrido terminado. Tu explicación queda aquí para revisarla, sin calificación automática.",
        "Walkthrough complete. Your explanation stays here for you to review, without automatic grading.",
      ),
    );
  });
  $("#explanation").addEventListener("input", () => $("#explanation").setCustomValidity(""));
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stop();
  });
  window.addEventListener("pagehide", resetPrediction);
  reduced.addEventListener("change", () => {
    if (reduced.matches)
      root.getAnimations({ subtree: true }).forEach((animation) => animation.cancel());
  });
}
