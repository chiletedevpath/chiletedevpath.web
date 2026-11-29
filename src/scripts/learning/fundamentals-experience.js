import { evaluateGrades, traceGrades } from "./fundamentals-engine.js";

export function initFundamentals(root) {
  if (root.dataset.initialized) return;
  root.dataset.initialized = "true";
  const $ = (selector) => root.querySelector(selector);
  const all = (selector) => root.querySelectorAll(selector);
  const en = root.dataset.lang === "en";
  const t = (es, english) => (en ? english : es);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const fields = [1, 2, 3].map((index) => $(`#grade-${index}`));
  const state = {
    prediction: null,
    step: -1,
    steps: [],
    values: [],
    timer: null,
    contrast: "normal",
  };
  const cases = {
    normal: ["12", "14", "10"],
    boundary: ["11", "11", "11"],
    invalid: ["12", "", "10"],
  };
  const labels = {
    pass: t("Aprueba", "Pass"),
    fail: t("No aprueba", "Fail"),
    invalid: t("Revisar datos", "Check data"),
  };
  const format = (value) =>
    new Intl.NumberFormat(en ? "en-US" : "es-PE", { maximumFractionDigits: 4 }).format(value);
  const write = (selector, value) => {
    $(selector).textContent = value;
  };
  const describe = (values) =>
    values.map((value) => (value.trim() === "" ? t("ausente", "missing") : value)).join(" · ");
  const initial = {
    "step-label": t("Sin comprobar", "Not checked"),
    "result-label": t("Resultado pendiente", "Result pending"),
    "input-values": t("Tres notas por revisar", "Three grades to check"),
    "validation-value": t("¿Son datos válidos?", "Are the data valid?"),
    calculation: t("El cálculo aún no se realiza", "No calculation yet"),
    "output-value": t("Todavía no hay una conclusión", "No conclusion yet"),
    status: t(
      "Identifica las entradas y lee la regla. Predice la salida antes de comprobarla.",
      "Identify the inputs and read the rule. Predict the output before checking it.",
    ),
  };
  const report = (checkpoint, status = "in_progress") =>
    root.dispatchEvent(
      new CustomEvent("learning:checkpoint", {
        bubbles: true,
        detail: { checkpoint, state: status },
      }),
    );
  const phase = (name) => {
    all("[data-stage]").forEach((item) => {
      if (item.dataset.stage === name) item.setAttribute("aria-current", "step");
      else item.removeAttribute("aria-current");
    });
    report({ predict: "identify", execute: "check", compare: "compare", explain: "explain" }[name]);
  };
  const stop = () => {
    clearTimeout(state.timer);
    state.timer = null;
    write("#play", "▶");
    $("#play").setAttribute("aria-label", t("Reproducir automáticamente", "Play automatically"));
  };
  const clearTrace = () =>
    all(".trace .active, .trace .visited, .trace .invalid, .reasoning .active").forEach((node) =>
      node.classList.remove("active", "visited", "invalid"),
    );
  const restart = () => {
    stop();
    state.prediction = null;
    state.step = -1;
    state.steps = [];
    state.values = [];
    phase("predict");
    clearTrace();
    all("[name=prediction]").forEach((input) => {
      input.checked = false;
    });
    fields.forEach((input) => input.removeAttribute("aria-invalid"));
    $("#prediction").hidden = false;
    $("#prediction-record").hidden = true;
    $("#begin").hidden = false;
    $("#begin").disabled = true;
    $("#new-prediction").hidden = true;
    for (const id of ["play", "reset", "next"]) $(`#${id}`).disabled = true;
    for (const id of ["after-run", "comparison", "reflection"]) $(`#${id}`).hidden = true;
    $("#explanation").value = "";
    $("#explanation").setCustomValidity("");
    write("#reflection-status", "");
    $("#progress").value = 0;
    for (const [id, value] of Object.entries(initial)) write(`#${id}`, value);
  };
  const message = (key, result) =>
    ({
      goal: t(
        "El objetivo es determinar el resultado. Antes de escribir una solución hay que acordar las reglas.",
        "The goal is to determine the result. Agree on the rules before writing a solution.",
      ),
      input: t(
        "Estas son las tres entradas. El mínimo 11 y los pesos iguales son reglas del caso, no notas adicionales.",
        "These are the three inputs. The minimum of 11 and equal weights are case rules, not additional grades.",
      ),
      invalid: t(
        `Revisar la nota ${result.invalid.join(", ")}: falta un dato o no cumple el formato o el rango. No se calcula un promedio.`,
        `Check grade ${result.invalid.join(", ")}: a value is missing or does not meet the format or range. No average is calculated.`,
      ),
      valid: t(
        "Las tres notas existen, tienen como máximo dos decimales y están entre 0 y 20.",
        "All three grades are present, have at most two decimal places and are between 0 and 20.",
      ),
      sum: t(
        `La suma de las tres notas es ${format(result.sum)}. Todavía no es el promedio.`,
        `The sum of the three grades is ${format(result.sum)}. This is not the average yet.`,
      ),
      mean: t(
        "Se divide la suma entre tres y se compara el promedio con 11. La decisión no utiliza un valor redondeado.",
        "Divide the sum by three and compare the average with 11. The decision does not use a rounded value.",
      ),
      invalidOutput: t(
        "La salida pide corregir los datos. Una nota ausente no se convierte en cero ni implica desaprobar.",
        "The output asks you to correct the data. A missing grade is not converted to zero and does not imply failure.",
      ),
      output: t(
        `La salida es «${labels[result.kind]}», de acuerdo con las entradas y las reglas declaradas.`,
        `The output is “${labels[result.kind]}”, based on the inputs and declared rules.`,
      ),
      end: t(
        "Recorrido terminado. Ahora contrasta un caso normal, uno límite y uno inválido antes de explicar tu razonamiento.",
        "Walkthrough complete. Now compare a normal, a boundary and an invalid case before explaining your reasoning.",
      ),
    })[key];
  const render = () => {
    const step = state.steps[state.step];
    const result = evaluateGrades(state.values);
    clearTrace();
    $(`[data-part="${step.part}"]`).classList.add("active");
    state.steps
      .slice(0, state.step)
      .forEach((item) => $(`[data-node="${item.node}"]`).classList.add("visited"));
    const node = $(`[data-node="${step.node}"]`);
    node.classList.add("active");
    write("#step-label", `${t("Paso", "Step")} ${state.step + 1} / ${state.steps.length}`);
    $("#progress").max = state.steps.length - 1;
    $("#progress").value = state.step;
    write("#status", message(step.message, result));
    write("#input-values", state.step >= 1 ? describe(state.values) : initial["input-values"]);
    write(
      "#validation-value",
      state.step < 2
        ? initial["validation-value"]
        : result.kind === "invalid"
          ? `${t("Revisar nota", "Check grade")} ${result.invalid.join(", ")}`
          : t("Tres datos válidos", "Three valid values"),
    );
    if (state.step >= 2 && result.kind === "invalid") {
      $("[data-node=validation]").classList.add("invalid");
      result.invalid.forEach((index) => fields[index - 1].setAttribute("aria-invalid", "true"));
      write(
        "#calculation",
        t("No se calcula: corrige primero los datos", "No calculation: correct the data first"),
      );
    } else if (state.steps.slice(0, state.step + 1).some((item) => item.operation === "mean"))
      write("#calculation", `${format(result.sum)} ÷ 3 = ${format(result.mean)}`);
    else if (step.operation === "sum")
      write("#calculation", `${t("Suma", "Sum")} = ${format(result.sum)}`);
    else write("#calculation", initial.calculation);
    write("#output-value", step.part === "output" ? labels[result.kind] : initial["output-value"]);
    write("#result-label", step.part === "output" ? labels[result.kind] : initial["result-label"]);
    if (!reduced.matches)
      node.animate([{ transform: "scale(.98)" }, { transform: "scale(1)" }], { duration: 220 });
    const ended = state.step === state.steps.length - 1;
    $("#next").disabled = ended;
    $("#play").disabled = ended;
    $("#after-run").hidden = !ended;
    if (ended) {
      stop();
      write(
        "#prediction-result",
        result.kind === state.prediction
          ? t(
              "Tu predicción coincide. Comprueba ahora otros casos.",
              "Your prediction matches. Now check other cases.",
            )
          : t(
              "El resultado difiere de tu predicción. Revisa qué dato o regla cambió la conclusión.",
              "The result differs from your prediction. Check which value or rule changed the conclusion.",
            ),
      );
    }
  };
  const next = () => {
    if (state.step >= 0 && state.step < state.steps.length - 1) {
      state.step++;
      render();
    }
  };
  fields.forEach((input) => input.addEventListener("input", restart));
  all("[name=prediction]").forEach((input) =>
    input.addEventListener("change", () => {
      state.prediction = input.value;
      $("#begin").disabled = false;
    }),
  );
  $("#begin").addEventListener("click", () => {
    if (!state.prediction) return;
    state.values = fields.map((input) => input.value);
    state.steps = traceGrades(state.values);
    state.step = 0;
    phase("execute");
    $("#prediction").hidden = true;
    $("#begin").hidden = true;
    $("#prediction-record").hidden = false;
    write(
      "#prediction-record",
      `${t("Tu predicción", "Your prediction")}: ${labels[state.prediction]}.`,
    );
    $("#new-prediction").hidden = false;
    for (const id of ["play", "reset", "next"]) $(`#${id}`).disabled = false;
    render();
    $("#next").focus({ preventScroll: true });
  });
  $("#next").addEventListener("click", () => {
    stop();
    next();
  });
  $("#reset").addEventListener("click", () => {
    stop();
    state.step = 0;
    phase("execute");
    fields.forEach((input) => input.removeAttribute("aria-invalid"));
    $("#comparison").hidden = true;
    $("#reflection").hidden = true;
    render();
  });
  $("#new-prediction").addEventListener("click", () => {
    restart();
    fields[0].focus();
  });
  $("#play").addEventListener("click", () => {
    if (state.timer) {
      stop();
      return;
    }
    const tick = () => {
      next();
      if (state.step < state.steps.length - 1) state.timer = setTimeout(tick, 1600);
      else stop();
    };
    write("#play", "Ⅱ");
    $("#play").setAttribute("aria-label", t("Pausar reproducción", "Pause playback"));
    state.timer = setTimeout(tick, 600);
  });
  const compare = () => {
    phase("compare");
    for (const [id, values] of [
      ["a", state.values],
      ["b", cases[state.contrast]],
    ]) {
      const result = evaluateGrades(values);
      write(`#case-${id}-input`, describe(values));
      write(
        `#case-${id}-process`,
        result.kind === "invalid"
          ? t("Validación incompleta → no hay promedio", "Incomplete validation → no average")
          : `${t("Promedio", "Average")}: ${format(result.mean)} · ${t("Mínimo", "Minimum")}: 11`,
      );
      write(`#case-${id}-output`, labels[result.kind]);
      $(`#case-${id}-output`).dataset.branch = result.kind;
    }
    write(
      "#contrast-label",
      {
        normal: t("CASO NORMAL", "NORMAL CASE"),
        boundary: t("CASO LÍMITE", "BOUNDARY CASE"),
        invalid: t("CASO INVÁLIDO", "INVALID CASE"),
      }[state.contrast],
    );
    write(
      "#comparison-insight",
      {
        normal: t(
          "Las tres notas son válidas. Comprueba que el promedio no es la suma: aquí es 12, no 36.",
          "All three grades are valid. Check that the average is not the sum: it is 12 here, not 36.",
        ),
        boundary: t(
          "El promedio es exactamente 11. Como la regla incluye la igualdad, la salida es «Aprueba».",
          "The average is exactly 11. Since the rule includes equality, the output is “Pass”.",
        ),
        invalid: t(
          "Falta una nota. No sabemos su valor: no debe convertirse en cero ni generar un promedio inventado.",
          "One grade is missing. Its value is unknown: it must not become zero or produce an invented average.",
        ),
      }[state.contrast],
    );
    all("[data-case]").forEach((button) =>
      button.setAttribute("aria-pressed", String(button.dataset.case === state.contrast)),
    );
  };
  const show = (element) => {
    if (!reduced.matches)
      element.animate(
        [
          { opacity: 0, transform: "translateY(8px)" },
          { opacity: 1, transform: "translateY(0)" },
        ],
        { duration: 260, easing: "ease-out" },
      );
    element.scrollIntoView({ behavior: reduced.matches ? "instant" : "smooth", block: "start" });
  };
  $("#open-compare").addEventListener("click", () => {
    state.contrast = "normal";
    compare();
    $("#comparison").hidden = false;
    show($("#comparison"));
    $("[data-case=normal]").focus({ preventScroll: true });
  });
  all("[data-case]").forEach((button) =>
    button.addEventListener("click", () => {
      state.contrast = button.dataset.case;
      compare();
    }),
  );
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
        "Recorrido terminado. Revisa que hayas distinguido entradas, reglas, validación, proceso y salida. Tu explicación no se califica automáticamente.",
        "Walkthrough complete. Check that you distinguished inputs, rules, validation, process and output. Your explanation is not automatically graded.",
      ),
    );
    report("explain", "completed");
  });
  $("#explanation").addEventListener("input", () => $("#explanation").setCustomValidity(""));
  root.addEventListener("learning:reset", () => {
    fields.forEach((input) => {
      input.value = input.defaultValue;
    });
    restart();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stop();
  });
  window.addEventListener("pagehide", () => {
    restart();
  });
  reduced.addEventListener("change", () => {
    if (reduced.matches)
      root.getAnimations({ subtree: true }).forEach((animation) => animation.cancel());
  });
}
