export function initAccessOverlay() {
  const dialog = document.querySelector("[data-access-overlay]");
  if (!dialog) return;
  const frame = dialog.querySelector("[data-access-frame]");
  let trigger, previousOverflow;
  const close = () => dialog.close();
  document.addEventListener("click", (event) => {
    const link = event.target.closest("a[href]");
    if (
      !link ||
      event.defaultPrevented ||
      event.button !== 0 ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey ||
      event.altKey
    )
      return;
    const url = new URL(link.href, location.href);
    if (
      url.origin !== location.origin ||
      url.pathname !== "/acceso/" ||
      link.hasAttribute("download")
    )
      return;
    event.preventDefault();
    trigger = link;
    const label = link.closest("li")?.querySelector("strong, h3, span")?.textContent?.trim();
    dialog.querySelector("h2").textContent =
      label || (document.documentElement.lang === "en" ? "My path" : "Mi camino");
    url.searchParams.set("interfaz", "superpuesta");
    url.searchParams.set("tema", document.documentElement.dataset.theme || "light");
    frame.src = url.href;
    dialog.dataset.connected = "false";
    previousOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    dialog.showModal();
  });
  dialog.querySelector("[data-access-close]").addEventListener("click", close);
  dialog.addEventListener("close", () => {
    frame.removeAttribute("src");
    document.documentElement.style.overflow = previousOverflow || "";
    trigger?.focus({ preventScroll: true });
  });
  window.addEventListener("message", (event) => {
    if (event.origin !== location.origin || event.source !== frame.contentWindow || !dialog.open)
      return;
    if (event.data?.type === "path:close") close();
    if (event.data?.type === "path:verified")
      dialog.dataset.connected = String(event.data.verified === true);
  });
  window.addEventListener("focus", () => {
    if (dialog.open) frame.contentWindow?.postMessage({ type: "path:focus" }, location.origin);
  });
}
