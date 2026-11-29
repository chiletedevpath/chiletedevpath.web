// Move the existing controls, not copies: Auth retains ownership of their state and events.
export function initWorkspaceChrome(root) {
  const verified = root.querySelector("#access-verified");
  if (!verified || !root.querySelector("[data-workspace-session]")) return;
  const placements = [
    ["#access-status", "[data-workspace-status]"],
    ["#access-identity", "[data-workspace-identity]"],
    ["#access-enroll", "[data-workspace-notices]"],
    ["#access-logout", "[data-workspace-session]"],
    ["#access-check-session", "[data-workspace-session]"],
  ].map(([selector, destination]) => {
    const node = root.querySelector(selector);
    const slot = root.querySelector(destination);
    const anchor = document.createComment(`origin ${selector}`);
    node.before(anchor);
    return { node, slot, anchor };
  });
  const sync = () => {
    for (const { node, slot, anchor } of placements) {
      if (!verified.hidden) {
        if (node.parentNode !== slot) slot.append(node);
      } else if (node.parentNode !== anchor.parentNode) anchor.after(node);
    }
  };
  new MutationObserver(sync).observe(verified, { attributes: true, attributeFilter: ["hidden"] });
  sync();
}
