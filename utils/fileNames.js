// Safe, unique file names for downloaded videos. No React / Expo imports (unit-tested).

const EXTENSIONS = { 'video/mp4': 'mp4', 'video/webm': 'webm', 'video/quicktime': 'mov', 'video/3gpp': '3gp' };

export function extensionForMime(mimeType) {
  const base = typeof mimeType === 'string' ? mimeType.split(';')[0].trim().toLowerCase() : '';
  return EXTENSIONS[base] || 'mp4';
}

/** Removes characters that are unsafe in file names and limits the length. */
export function sanitizeFileName(value, maxLength = 60) {
  const cleaned = String(value || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\w\s-]/g, ' ')
    .replace(/[\s_]+/g, '_')
    .replace(/^[_-]+|[_-]+$/g, '')
    .slice(0, maxLength)
    .replace(/[_-]+$/g, '');
  return cleaned || 'video';
}

/**
 * Builds "<title>_<quality>_<timestamp>.<ext>". The timestamp plus a random suffix
 * makes names unique so an existing file is never overwritten.
 */
export function buildFileName({ title, platform, id, quality, mimeType }, now = Date.now(), random = Math.random) {
  const base = sanitizeFileName(title || `${platform || 'video'}_${id || ''}`);
  const qualityPart = quality ? `_${sanitizeFileName(quality, 10)}` : '';
  const suffix = Math.floor(random() * 1e6).toString(36);
  return `${base}${qualityPart}_${now}${suffix}.${extensionForMime(mimeType)}`;
}
