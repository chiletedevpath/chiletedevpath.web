export function accessResetPath(expired = false) {
  const params = new URLSearchParams();
  if (expired) params.set("expired", "1");
  if (window.parent !== window && document.documentElement.dataset.accessEmbedded === "true") {
    params.set("interfaz", "superpuesta");
    params.set("tema", document.documentElement.dataset.theme === "dark" ? "dark" : "light");
  }
  return `/acceso/${params.size ? `?${params}` : ""}`;
}

export function initEmbeddedAccess(root) {
  if (
    window.parent === window ||
    new URLSearchParams(location.search).get("interfaz") !== "superpuesta"
  )
    return;
  document.documentElement.dataset.accessEmbedded = "true";
  const theme = new URLSearchParams(location.search).get("tema");
  if (["light", "dark"].includes(theme)) document.documentElement.dataset.theme = theme;
  const verified = root.querySelector("#access-verified");
  const status = root.querySelector("#access-status");
  const syncStatus = () => {
    status.dataset.idle = String(
      !status.textContent.trim() ||
        status.textContent.trim() === "Introduce tu correo y contraseña.",
    );
  };
  new MutationObserver(syncStatus).observe(status, {
    childList: true,
    characterData: true,
    subtree: true,
  });
  syncStatus();
  let opened = false;
  const sync = () => {
    const active = !verified.hidden;
    window.parent.postMessage({ type: "path:verified", verified: active }, location.origin);
    if (!active) opened = false;
  };
  new MutationObserver(sync).observe(verified, { attributes: true, attributeFilter: ["hidden"] });
  root.addEventListener("learning:personal-ready", () => {
    if (opened || verified.hidden) return;
    opened = true;
    root.dispatchEvent(new CustomEvent("learning:open-requested"));
  });
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    event.preventDefault();
    window.parent.postMessage({ type: "path:close" }, location.origin);
  });
  root.querySelector(".access-guest a")?.addEventListener("click", (event) => {
    event.preventDefault();
    window.parent.postMessage({ type: "path:close" }, location.origin);
  });
  window.addEventListener("message", (event) => {
    if (
      event.origin === location.origin &&
      event.source === window.parent &&
      event.data?.type === "path:focus"
    )
      root.dispatchEvent(new CustomEvent("learning:check-session"));
  });
  sync();
}
