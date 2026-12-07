const crypto = require('crypto');
const renderConfig = require('../../config/render');
const { isRenderToken, logIdOf } = require('./renderToken');

/**
 * Keeps signed render configs on the backend. The app only ever sees an opaque id.
 *
 * With `tokens` (RENDER_TOKEN_SECRET set) the id is an encrypted, self-contained token: an instance
 * that does not hold the entry in memory (after a restart, or a different instance) rebuilds it from
 * the token. Without `tokens`, ids are random UUIDs kept only in memory (previous behaviour).
 */
function createRenderStore({ now = Date.now, ttlMs = renderConfig.configTtlMs, tokens = null } = {}) {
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

  const keyOf = (meta) => `${meta.platform}:${meta.videoId}:${meta.quality || 'default'}:${meta.repId || ''}`;

  function addEntry(id, { config, meta, createdAt, expiresAt, recovered }) {
    const entry = {
      id,
      logId: logIdOf(id),
      key: keyOf(meta),
      config,
      meta,
      createdAt,
      expiresAt,
      configExpired: false,
      recovered,
      job: null,
      starting: null,
      watching: false,
    };
    entries.set(id, entry);
    return entry;
  }

  /**
   * Finds an entry: { state: 'ok', entry } | { state: 'expired' } | { state: 'missing' }.
   * Tokens unknown to this instance are decrypted and rebuilt; tampered or foreign tokens are 'missing'.
   */
  function lookup(id) {
    sweep();
    const entry = entries.get(id);
    if (entry) return { state: 'ok', entry };
    if (!tokens || !isRenderToken(id)) return { state: 'missing' };
    const opened = tokens.open(id);
    if (opened.status === 'expired') return { state: 'expired' };
    if (opened.status !== 'ok') return { state: 'missing' };
    return {
      state: 'ok',
      entry: addEntry(id, {
        config: opened.config,
        meta: opened.meta,
        createdAt: opened.issuedAt,
        expiresAt: opened.expiresAt,
        recovered: true,
      }),
    };
  }

  return {
    /** Stores a validated config; reuses the existing id for the same video/quality while valid. */
    register(config, meta) {
      sweep();
      const key = keyOf(meta);
      const existingId = byKey.get(key);
      const existing = existingId && entries.get(existingId);
      if (existing && !existing.configExpired && now() <= existing.expiresAt) return existingId;

      const createdAt = now();
      const expiresAt = createdAt + ttlMs;
      // An oversized token (very long signed URL) falls back to a memory-only id.
      const id = (tokens && tokens.seal(config, meta, expiresAt)) || crypto.randomUUID();
      addEntry(id, { config, meta, createdAt, expiresAt, recovered: false });
      byKey.set(key, id);
      return id;
    },
    lookup,
    get(id) {
      const found = lookup(id);
      return found.state === 'ok' ? found.entry : null;
    },
    size: () => entries.size,
  };
}

module.exports = { createRenderStore };
