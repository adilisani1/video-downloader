/** Minimal in-memory TTL cache. */
function createTtlCache({ ttlMs, maxEntries = 200, now = Date.now }) {
  const map = new Map();
  return {
    get(key) {
      const hit = map.get(key);
      if (!hit) return undefined;
      if (now() > hit.expiresAt) {
        map.delete(key);
        return undefined;
      }
      return hit.value;
    },
    set(key, value) {
      if (map.size >= maxEntries) map.delete(map.keys().next().value);
      map.set(key, { value, expiresAt: now() + ttlMs });
    },
    size: () => map.size,
  };
}

module.exports = { createTtlCache };
