import { getLearningActivity } from "../../data/learning-catalog.js";
import { initContentProgress } from "./content-progress.js";
import { parseMaterialPath } from "../../data/material-contract.js";
export function initConsoleTopic(client, root, panel) {
  const topics = [...panel.querySelectorAll("[data-console-topic]")].map((area) =>
    initSourceTopic(client, root, panel, area),
  );
  return {
    reset: () => topics.forEach((topic) => topic.reset()),
    activate: async (id) => {
      await Promise.all(topics.map((topic) => topic.activate(id)));
    },
  };
}
function initSourceTopic(client, root, panel, area) {
  const definition = getLearningActivity(area.dataset.activityId);
  const continuation =
    definition.id === "programming-console" ? root.querySelector("[data-continue-console]") : null;
  const continueButton = continuation?.querySelector("[data-continue-console-open]");
  const progress = initContentProgress(
    client,
    area,
    (record) => {
      if (!continuation) return;
      continuation.hidden = !record;
      continueButton.disabled = !record;
      continueButton.textContent =
        record?.state === "completed" ? "Repasar tema →" : "Continuar tema →";
      continuation.querySelector("[data-continue-console-record]").textContent = !record
        ? ""
        : record.state === "completed"
          ? "Tema terminado, declarado por ti."
          : "En curso · Lectura de materiales.";
    },
    definition.id,
  );
  const progressPanel = area.querySelector("[data-console-progress]");
  const button = area.querySelector("[data-console-open]");
  continueButton?.addEventListener("click", () => {
    if (continueButton.disabled || panel.hidden) return;
    area.scrollIntoView({ behavior: "instant", block: "start" });
    button.click();
  });
  const status = area.querySelector("[data-console-status]");
  const files = area.querySelector("[data-console-files]");
  const filters = area.querySelector("[data-console-filters]");
  const language = area.querySelector("[data-console-language]");
  const kind = area.querySelector("[data-console-kind]");
  const count = area.querySelector("[data-console-count]");
  const objectUrls = new Set();
  const filter = () => {
    let visible = 0;
    for (const item of files.children) {
      item.hidden = !(
        (language.value === "all" || item.dataset.language === language.value) &&
        (kind.value === "all" || item.dataset.kind === kind.value)
      );
      if (!item.hidden) visible++;
    }
    count.textContent = `${visible} de ${files.children.length} materiales`;
  };
  language.addEventListener("change", filter);
  kind.addEventListener("change", filter);
  let epoch = 0,
    controller;
  const reset = () => {
    progress.reset();
    progressPanel.hidden = true;
    epoch++;
    controller?.abort();
    files.replaceChildren();
    for (const url of objectUrls) URL.revokeObjectURL(url);
    objectUrls.clear();
    filters.hidden = true;
    language.value = "all";
    kind.value = "all";
    count.textContent = "";
    status.textContent = "";
    button.disabled = false;
  };
  button.addEventListener("click", async () => {
    reset();
    const generation = epoch;
    controller = new AbortController();
    button.disabled = true;
    status.textContent = "Consultando materiales…";
    try {
      const { data, error } = await client.auth.getSession();
      if (error || !data.session?.access_token) throw new Error();
      const url = new URL("/functions/v1/learning-content", root.dataset.url);
      url.search = new URLSearchParams({
        activity: definition.id,
        version: String(definition.version),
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
      if (
        row.activity_id !== definition.id ||
        row.version !== definition.version ||
        row.language !== "es" ||
        row.body?.format !== definition.format ||
        row.body.materials?.length !== definition.materialCount
      )
        throw new Error();
      const fragment = document.createDocumentFragment();
      const paths = new Set();
      for (const file of row.body.materials) {
        if (typeof file.text !== "string" || file.text.length > 100000) throw new Error();
        const material = parseMaterialPath(file.path);
        if (paths.has(file.path)) throw new Error();
        paths.add(file.path);
        const bytes = new TextEncoder().encode(file.text);
        const hash = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)), (b) =>
          b.toString(16).padStart(2, "0"),
        ).join("");
        if (bytes.length !== file.bytes || hash !== file.sha256) throw new Error();
        const details = document.createElement("details");
        details.dataset.language = material.language;
        details.dataset.kind = material.kind;
        const summary = document.createElement("summary");
        summary.textContent = file.path;
        details.append(summary);
        const pre = document.createElement("pre");
        const code = document.createElement("code");
        code.textContent = file.text;
        pre.append(code);
        details.append(pre);
        const download = document.createElement("button");
        download.type = "button";
        download.textContent = "Descargar archivo";
        download.addEventListener("click", () => {
          if (generation !== epoch) return;
          const url = URL.createObjectURL(new Blob([bytes], { type: "text/plain;charset=utf-8" }));
          objectUrls.add(url);
          const link = document.createElement("a");
          link.href = url;
          link.download = material.filename;
          link.click();
          setTimeout(() => {
            URL.revokeObjectURL(url);
            objectUrls.delete(url);
          }, 1000);
        });
        details.append(download);
        fragment.append(details);
      }
      if (generation !== epoch) return;
      files.replaceChildren(fragment);
      const heading = area.querySelector("h3");
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
      filters.hidden = false;
      filter();
      status.textContent = `${definition.materialCount} materiales cargados y verificados. Ejecuta el código en tu entorno.`;
      await progress.activate(data.session.user.id);
      if (generation !== epoch) {
        progress.reset();
        return;
      }
      progressPanel.hidden = false;
    } catch {
      if (generation === epoch) {
        files.replaceChildren();
        status.textContent =
          "No se pudieron verificar los materiales. No se muestra contenido incompleto.";
      }
    } finally {
      if (generation === epoch) button.disabled = false;
    }
  });
  return { reset, activate: (id) => progress.activate(id) };
}
