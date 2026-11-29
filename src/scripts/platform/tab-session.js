export const TAB_SESSION_KEY = "cdp-pilot-tab-session";
const duration = 30 * 60 * 1000;

export function createTabSession(storage, now = Date.now) {
  let enabled = false;
  let expires = 0;
  const memory = new Map();
  const clear = () => {
    enabled = false;
    expires = 0;
    memory.clear();
    try {
      storage.removeItem(TAB_SESSION_KEY);
    } catch {
      /* Storage may be unavailable. */
    }
  };
  const read = () => {
    try {
      const value = JSON.parse(storage.getItem(TAB_SESSION_KEY));
      if (
        !value ||
        !Number.isFinite(value.expires) ||
        value.expires <= now() ||
        value.expires > now() + duration ||
        typeof value.value !== "string"
      ) {
        clear();
        return null;
      }
      enabled = true;
      expires = value.expires;
      memory.set(value.key, value.value);
      return value;
    } catch {
      clear();
      return null;
    }
  };
  read();
  return {
    get enabled() {
      return enabled;
    },
    get remaining() {
      return enabled ? Math.max(0, expires - now()) : 0;
    },
    enable(value) {
      clear();
      if (value) {
        enabled = true;
        expires = now() + duration;
      }
    },
    clear,
    rekey(key) {
      const value = memory.values().next().value;
      memory.clear();
      if (value !== undefined) memory.set(key, value);
    },
    getItem(key) {
      if (enabled && expires <= now()) clear();
      return memory.get(key) ?? null;
    },
    setItem(key, value) {
      if (enabled && expires <= now()) {
        clear();
        return;
      }
      memory.set(key, value);
      if (!enabled) return;
      try {
        storage.setItem(TAB_SESSION_KEY, JSON.stringify({ key, value, expires }));
      } catch {
        clear();
      }
    },
    removeItem() {
      clear();
    },
  };
}
