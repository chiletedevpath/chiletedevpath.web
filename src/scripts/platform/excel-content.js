import { getLearningActivity } from "../../data/learning-catalog.js";
import { validateWorkbookBundle } from "../../data/workbook-contract.js";
import { initContentProgress } from "./content-progress.js";

export function initExcelContent(client, root, panel) {
  const topics = [...panel.querySelectorAll("[data-excel-topic]")].map((area) => {
    const definition = getLearningActivity(area.dataset.activityId);
    const progress = initContentProgress(client, area, definition.id);
    const button = area.querySelector("[data-excel-open]");
    const status = area.querySelector("[data-excel-status]");
    const files = area.querySelector("[data-excel-files]");
    const controls = area.querySelector("[data-excel-progress]");
    const urls = new Set();
    let epoch = 0,
      subject = null,
      controller;
    const clear = () => {
      controller?.abort();
      files.replaceChildren();
      for (const url of urls) URL.revokeObjectURL(url);
      urls.clear();
      controls.hidden = true;
      status.textContent = "";
    };
    const reset = () => {
      epoch++;
      subject = null;
      clear();
      progress.reset();
      button.disabled = true;
    };
    button.addEventListener("click", async () => {
      if (!subject) return;
      const generation = ++epoch;
      const owner = subject;
      clear();
      controller = new AbortController();
      button.disabled = true;
      status.textContent = "Consultando libros…";
      try {
        const { data, error } = await client.auth.getSession();
        if (generation !== epoch) return;
        if (error || data.session?.user.id !== owner || !data.session.access_token)
          throw new Error();
        const url = new URL("/functions/v1/learning-content", root.dataset.url);
        url.search = new URLSearchParams({
          activity: definition.id,
          version: String(definition.version),
          lang: "es",
        });
        const response = await fetch(url, {
          headers: {
            apikey: root.dataset.key,
            Authorization: `Bearer ${data.session.access_token}`,
          },
          cache: "no-store",
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(15000)]),
        });
        if (!response.ok) throw new Error();
        const declaredSize = Number(response.headers.get("content-length"));
        if (declaredSize > 750000) throw new Error();
        const text = await response.text();
        if (text.length > 750000) throw new Error();
        const materials = await validateWorkbookBundle(
          JSON.parse(text),
          definition,
          crypto.subtle.digest.bind(crypto.subtle),
        );
        if (generation !== epoch) return;
        const fragment = document.createDocumentFragment();
        for (const material of materials) {
          const item = document.createElement("li");
          const name = document.createElement("span");
          name.textContent = material.name;
          const download = document.createElement("button");
          download.type = "button";
          download.textContent = "Descargar XLSX";
          download.setAttribute("aria-label", `Descargar ${material.name}`);
          download.addEventListener("click", () => {
            if (generation !== epoch || subject !== owner) return;
            const href = URL.createObjectURL(
              new Blob([material.bytes], {
                type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
              }),
            );
            urls.add(href);
            const link = document.createElement("a");
            link.href = href;
            link.download = material.name;
            link.click();
            setTimeout(() => {
              URL.revokeObjectURL(href);
              urls.delete(href);
            }, 1000);
          });
          item.append(name, download);
          fragment.append(item);
        }
        files.replaceChildren(fragment);
        controls.hidden = false;
        status.textContent = `${materials.length} ${materials.length === 1 ? "libro disponible" : "libros disponibles"}.`;
      } catch {
        if (generation === epoch) {
          clear();
          status.textContent = "No se pudieron verificar los libros. Vuelve a intentarlo.";
        }
      } finally {
        if (generation === epoch) button.disabled = !subject;
      }
    });
    reset();
    return {
      reset,
      activate: async (id) => {
        reset();
        const generation = epoch;
        subject = id;
        await progress.activate(id);
        if (generation === epoch) button.disabled = false;
      },
    };
  });
  return {
    reset: () => topics.forEach((topic) => topic.reset()),
    activate: (id) => Promise.all(topics.map((topic) => topic.activate(id))),
  };
}
