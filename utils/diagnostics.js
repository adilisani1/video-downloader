// Safe diagnostics: hostnames, statuses, codes and sizes only. No URL paths, queries or tokens.
// No React / Expo imports (unit-tested).

/** "https://host/path?sig=..." -> "host"; anything unparseable -> "invalid-url". */
export function safeHost(value) {
  try {
    return new URL(value).hostname || 'invalid-url';
  } catch {
    return 'invalid-url';
  }
}

/** Removes URLs and file paths from an error message and shortens it. */
export function sanitizeErrorText(text, max = 160) {
  return String(text || '')
    .replace(/(https?|wss?|file|content):\/\/\S+/gi, '[link]')
    .replace(/(\/[\w.-]+){2,}/g, '[path]')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

/** Native error details safe to log: code, class name and sanitized message. */
export function describeNativeError(error) {
  return {
    code: typeof error?.code === 'string' ? error.code : null,
    name: typeof error?.name === 'string' ? error.name : null,
    message: sanitizeErrorText(error?.message || error),
  };
}

/** HTTP status from a native message such as "Unable to download a file: HTTP 403". */
export function httpStatusFromMessage(message) {
  const match = String(message || '').match(/\b(?:HTTP|status:?)\s*(\d{3})\b/i);
  return match ? Number(match[1]) : null;
}

/**
 * Builds the safe debug record attached to a failed download.
 * Contains no URLs (hostname only), no tokens and no file paths.
 */
export function buildDebugDetails({ stage, error, url, expectedSize, receivedBytes, totalBytes, extra }) {
  const native = error ? describeNativeError(error) : { code: null, name: null, message: null };
  return {
    stage,
    nativeName: native.name,
    nativeCode: native.code,
    nativeMessage: native.message || null,
    httpStatus: error ? httpStatusFromMessage(error?.message || error) ?? error?.response?.status ?? null : null,
    outputHost: url ? safeHost(url) : null,
    expectedSize: Number.isFinite(expectedSize) ? expectedSize : null,
    reportedTotalBytes: Number.isFinite(totalBytes) ? totalBytes : null,
    receivedBytes: Number.isFinite(receivedBytes) ? receivedBytes : 0,
    ...(extra || {}),
    capturedAt: new Date().toISOString(),
  };
}

/** Plain-text version for copying. */
export function formatDebugDetails(debug) {
  if (!debug) return '';
  return Object.entries(debug)
    .map(([key, value]) => `${key}: ${value === null || value === undefined || value === '' ? '-' : value}`)
    .join('\n');
}

/** Development-only log line (Metro terminal). */
export function logStage(stage, details) {
  if (typeof __DEV__ !== 'undefined' && !__DEV__) return;
  console.warn(`[dl:${stage}]`, JSON.stringify(details));
}
