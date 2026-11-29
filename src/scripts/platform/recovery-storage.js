// Persist only short-lived PKCE verifiers; sessions and user objects stay in memory.
export function createRecoveryStorage(disk, now = Date.now, options = {}) {
  const prefix = options.prefix || "cdp-recovery:";
  const lifetime = options.lifetime || 5 * 60 * 1000;
  const keyPrefix = options.keyPrefix || "cdp-recovery-";
  const memory = new Map();
  const transient = (key) => key.startsWith(keyPrefix) && key.endsWith("-code-verifier");
  const clear = () => {
    for (let i = disk.length - 1; i >= 0; i--) {
      const key = disk.key(i);
      if (key?.startsWith(prefix)) disk.removeItem(key);
    }
    memory.clear();
  };
  const storage = {
    getItem(key) {
      if (!transient(key)) return memory.get(key) || null;
      try {
        const entry = JSON.parse(disk.getItem(prefix + key));
        if (
          !entry ||
          !Number.isFinite(entry.expires) ||
          entry.expires <= now() ||
          entry.expires > now() + lifetime ||
          typeof entry.value !== "string"
        ) {
          disk.removeItem(prefix + key);
          return null;
        }
        return entry.value;
      } catch {
        disk.removeItem(prefix + key);
        return null;
      }
    },
    setItem(key, value) {
      if (transient(key))
        disk.setItem(prefix + key, JSON.stringify({ value, expires: now() + lifetime }));
      else memory.set(key, value);
    },
    removeItem(key) {
      if (transient(key)) disk.removeItem(prefix + key);
      memory.delete(key);
    },
  };
  // Purge expired entries without touching pending valid recovery links.
  for (let i = disk.length - 1; i >= 0; i--) {
    const key = disk.key(i);
    if (key?.startsWith(prefix)) storage.getItem(key.slice(prefix.length));
  }
  return { storage, clear };
}
