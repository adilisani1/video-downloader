/**
 * Render API settings, based on the provider's public Render API documentation
 * (https://docs.smvd.xyz/render-api/ and https://docs.smvd.xyz/api/ "Server-side rendering").
 */
module.exports = {
  // Only these hosts may be contacted for render execution and status (SSRF protection).
  allowedRenderHosts: ['render-api-v3.smvd.xyz'],
  // How long we keep a render config locally. Signed URLs carry their own expiry; a 410 from the
  // provider marks the config expired earlier.
  configTtlMs: 60 * 60 * 1000,
  executionTimeoutMs: 30 * 1000,
  // Bounded status tracking: overall limit, plus a few reconnects if the event stream drops.
  maxWatchMs: 15 * 60 * 1000,
  maxReconnects: 3,
  reconnectDelayMs: 2000,
  // Reuse a video's details (and its render configs) instead of spending credits again.
  videoInfoCacheTtlMs: 15 * 60 * 1000,
};
