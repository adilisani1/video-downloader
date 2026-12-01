const crypto = require('crypto');
const renderConfig = require('../../config/render');

/**
 * Keeps signed render configs on the backend. The app only ever sees an opaque random id.
 * In memory: entries are lost when the server restarts (the app then gets RENDER_NOT_FOUND).
 */
function createRenderStore({ now = Date.now, ttlMs = renderConfig.configTtlMs } = {}) {
  const entries = new Map();
  const byKey = new Map();

  function sweep() {
    const time = now();
    for (const [id, entry] of entries) {
      const jobActive = entry.job && !['done', 'failed'].includes(entry.job.status);
      if (time > entry.expiresAt && !jobActive) {
        entries.delete(id);
        if (byKey.get(entry.key) === id) byKey.delete(entry.key);
      }
    }
  }

  return {
    /** Stores a validated config; reuses the existing id for the same video/quality while valid. */
    register(config, meta) {
      sweep();
      const key = `${meta.platform}:${meta.videoId}:${meta.quality || 'default'}:${meta.repId || ''}`;
      const existingId = byKey.get(key);
      const existing = existingId && entries.get(existingId);
      if (existing && !existing.configExpired && now() <= existing.expiresAt) return existingId;

      const id = crypto.randomUUID();
      entries.set(id, {
        id,
        key,
        config,
        meta,
        createdAt: now(),
        expiresAt: now() + ttlMs,
        configExpired: false,
        job: null,
        starting: null,
        watching: false,
      });
      byKey.set(key, id);
      return id;
    },
    get(id) {
      sweep();
      return entries.get(id) || null;
    },
    size: () => entries.size,
  };
}

module.exports = { createRenderStore };
