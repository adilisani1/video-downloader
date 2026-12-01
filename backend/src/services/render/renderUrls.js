const { allowedRenderHosts } = require('../../config/render');

// Signed execution URLs embed the full job description (including source links), so they can be
// several KB long (a live YouTube 720p executionUrl was 6,060 characters). Hard upper bound: 64 KB.
const MAX_URL_LENGTH = 65536;

function parse(value) {
  if (typeof value !== 'string' || value.length > MAX_URL_LENGTH) return null;
  try {
    return new URL(value);
  } catch {
    return null;
  }
}

/** True for https:// (or wss://) URLs on an allow-listed render host, without credentials or custom ports. */
function isAllowedRenderUrl(value, protocol = 'https:') {
  const url = parse(value);
  return Boolean(
    url &&
      url.protocol === protocol &&
      allowedRenderHosts.includes(url.hostname.toLowerCase()) &&
      !url.username &&
      !url.password &&
      (url.port === '' || url.port === (protocol === 'wss:' ? '443' : '443'))
  );
}

/** Final output links may be on any host, but must be plain HTTPS without credentials. */
function isSafeOutputUrl(value) {
  const url = parse(value);
  return Boolean(url && url.protocol === 'https:' && !url.username && !url.password && url.hostname);
}

/**
 * Returns a validated render config, or null when it is missing or points to an unexpected host.
 * Only executionUrl and sseStatusUrl are used; statusUrl (WebSocket) is validated but not needed.
 */
function validateRenderConfig(config) {
  if (!config || typeof config !== 'object') return null;
  const { executionUrl, sseStatusUrl, statusUrl } = config;
  if (!isAllowedRenderUrl(executionUrl) || !isAllowedRenderUrl(sseStatusUrl)) return null;
  if (statusUrl !== undefined && !isAllowedRenderUrl(statusUrl, 'wss:')) return null;
  return { executionUrl, sseStatusUrl };
}

/** Removes URLs from provider messages before they are stored or returned. */
function stripUrls(text) {
  return String(text || '')
    .replace(/(https?|wss?):\/\/\S+/gi, '[link]')
    .slice(0, 200);
}

/**
 * Explains why a render URL would be rejected, using only safe facts:
 * protocol, hostname, port and length. Never paths, query strings or tokens.
 */
function describeRenderUrl(value, protocol = 'https:') {
  if (value === undefined) return { present: false };
  if (typeof value !== 'string') return { present: true, type: typeof value, reason: 'not_a_string' };
  const info = { present: true, length: value.length };
  let url;
  try {
    url = new URL(value);
  } catch {
    return { ...info, reason: 'unparseable' };
  }
  Object.assign(info, { protocol: url.protocol, host: url.hostname, port: url.port || null });
  if (value.length > MAX_URL_LENGTH) info.reason = `too_long(>${MAX_URL_LENGTH})`;
  else if (url.protocol !== protocol) info.reason = `protocol_not_${protocol.replace(':', '')}`;
  else if (!allowedRenderHosts.includes(url.hostname.toLowerCase())) info.reason = 'host_not_allowed';
  else if (url.username || url.password) info.reason = 'has_credentials';
  else if (url.port && url.port !== '443') info.reason = 'custom_port';
  return info;
}

/** Safe diagnostic summary of a render config (field names, hosts, lengths, rejection reasons). */
function diagnoseRenderConfig(config) {
  if (!config || typeof config !== 'object') return { valid: false, reason: 'missing_or_not_object' };
  const fields = Object.keys(config);
  const urls = {
    executionUrl: describeRenderUrl(config.executionUrl),
    sseStatusUrl: describeRenderUrl(config.sseStatusUrl),
    statusUrl: describeRenderUrl(config.statusUrl, 'wss:'),
  };
  const problems = [];
  for (const [name, info] of Object.entries(urls)) {
    if (name !== 'statusUrl' && !info.present) problems.push(`${name}:missing`);
    else if (info.reason) problems.push(`${name}:${info.reason}`);
  }
  return { valid: problems.length === 0 && validateRenderConfig(config) !== null, fields, urls, problems };
}

module.exports = { isAllowedRenderUrl, isSafeOutputUrl, validateRenderConfig, diagnoseRenderConfig, stripUrls };
