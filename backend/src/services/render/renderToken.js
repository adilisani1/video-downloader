const crypto = require('crypto');
const zlib = require('zlib');
const { validateRenderConfig } = require('./renderUrls');

/**
 * Self-contained render ids. The validated render config and its metadata are compressed and
 * encrypted with AES-256-GCM, so any server instance (or the same one after a restart) holding the
 * same RENDER_TOKEN_SECRET can rebuild the entry. The app only sees an opaque string; the signed
 * provider URLs inside stay unreadable, and any modification fails GCM authentication.
 *
 * Format: "v1." + base64url(iv[12] | tag[16] | ciphertext)
 */
const PREFIX = 'v1.';
const AAD = Buffer.from('render-token-v1');
// Kept well below common proxy request-line limits (8 KB): the id travels in the URL path.
const MAX_TOKEN_LENGTH = 7000;
const TOKEN_PATTERN = /^v1\.[A-Za-z0-9_-]+$/;

/** Parses RENDER_TOKEN_SECRET: 64 hex characters or base64/base64url of exactly 32 bytes. */
function parseSecret(value) {
  if (typeof value !== 'string' || !value.trim()) return null;
  const text = value.trim();
  const key = /^[0-9a-f]{64}$/i.test(text) ? Buffer.from(text, 'hex') : Buffer.from(text, 'base64');
  return key.length === 32 ? key : null;
}

function createRenderTokens({ secret, now = Date.now, maxLength = MAX_TOKEN_LENGTH }) {
  const key = Buffer.isBuffer(secret) ? secret : parseSecret(secret);
  if (!key || key.length !== 32) throw new Error('RENDER_TOKEN_SECRET must be 32 bytes (64 hex characters or base64).');

  /** Returns a token, or null when it would be too long for a URL path (caller falls back to a memory id). */
  function seal(config, meta, expiresAt) {
    const payload = {
      e: config.executionUrl,
      s: config.sseStatusUrl,
      m: { platform: meta.platform, videoId: meta.videoId, quality: meta.quality ?? null, repId: meta.repId ?? null },
      iat: now(),
      exp: expiresAt,
    };
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
    cipher.setAAD(AAD);
    const body = Buffer.concat([cipher.update(zlib.deflateRawSync(Buffer.from(JSON.stringify(payload)))), cipher.final()]);
    const token = PREFIX + Buffer.concat([iv, cipher.getAuthTag(), body]).toString('base64url');
    return token.length <= maxLength ? token : null;
  }

  /**
   * Returns { status: 'ok', config, meta, issuedAt, expiresAt } | { status: 'expired' } | { status: 'invalid' }.
   * Never throws and never reveals why decryption failed.
   */
  function open(token) {
    if (typeof token !== 'string' || token.length > maxLength || !TOKEN_PATTERN.test(token)) return { status: 'invalid' };
    try {
      const raw = Buffer.from(token.slice(PREFIX.length), 'base64url');
      if (raw.length < 12 + 16 + 1) return { status: 'invalid' };
      const decipher = crypto.createDecipheriv('aes-256-gcm', key, raw.subarray(0, 12));
      decipher.setAAD(AAD);
      decipher.setAuthTag(raw.subarray(12, 28));
      const plain = Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]);
      const payload = JSON.parse(zlib.inflateRawSync(plain, { maxOutputLength: 256 * 1024 }).toString('utf8'));

      // Defense in depth: the same host/protocol checks as when the config was first received.
      const config = validateRenderConfig({ executionUrl: payload.e, sseStatusUrl: payload.s });
      const meta = payload.m;
      if (!config || !meta || typeof meta.platform !== 'string' || !Number.isFinite(payload.exp)) return { status: 'invalid' };
      if (now() > payload.exp) return { status: 'expired' };
      return { status: 'ok', config, meta, issuedAt: payload.iat, expiresAt: payload.exp };
    } catch {
      return { status: 'invalid' };
    }
  }

  return { seal, open };
}

const isRenderToken = (id) => typeof id === 'string' && id.startsWith(PREFIX);

/** Short, non-reversible label for logs (never log the id itself). */
const logIdOf = (id) => crypto.createHash('sha256').update(String(id)).digest('hex').slice(0, 8);

module.exports = { createRenderTokens, parseSecret, isRenderToken, logIdOf, MAX_TOKEN_LENGTH, TOKEN_PATTERN };
