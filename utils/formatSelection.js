// Pure helpers for choosing and describing video formats. No React / Expo imports (unit-tested).

/** "video/mp4; codecs=avc1" -> "MP4". Codec details are never shown to users. */
export function fileTypeLabel(mimeType) {
  if (typeof mimeType !== 'string' || !mimeType.includes('/')) return null;
  const subtype = mimeType.split(';')[0].split('/')[1].trim().toLowerCase();
  const names = { mp4: 'MP4', webm: 'WEBM', quicktime: 'MOV', '3gpp': '3GP' };
  return names[subtype] || subtype.toUpperCase();
}

export const isMp4 = (format) => fileTypeLabel(format?.mimeType) === 'MP4';

/** Has a direct URL and needs no server preparation. */
export const isDirectDownload = (format) => Boolean(format?.downloadUrl) && !format?.requiresRender;

/** Needs server preparation (video + audio merged) and the backend gave us a render id for it. */
export const isPreparedDownload = (format) => Boolean(format?.requiresRender && format?.renderId);

export const isDownloadable = (format) => isDirectDownload(format) || isPreparedDownload(format);

/** Why a format cannot be downloaded right now, or null when it can. */
export function getDownloadBlockReason(format) {
  if (!format) return 'Select a quality first.';
  if (format.requiresRender && !format.renderId) return 'This quality cannot be prepared right now.';
  if (!format.requiresRender && !format.downloadUrl) return 'No download link is available for this quality.';
  return null;
}

function rank(format) {
  if (isDirectDownload(format)) {
    if (format.hasAudio && isMp4(format)) return 5;
    if (format.hasAudio) return 4;
    return 2; // video only
  }
  if (isPreparedDownload(format)) return format.hasAudio ? 3 : 1;
  return 0; // unavailable
}

/** Display order: direct with audio, prepared with audio, video-only, then unavailable. */
export function sortFormatsForDisplay(formats) {
  return [...(Array.isArray(formats) ? formats : [])].sort(
    (a, b) => rank(b) - rank(a) || (b.height || 0) - (a.height || 0)
  );
}

/**
 * Best format with audio: a direct one (MP4 preferred, highest resolution) when available,
 * otherwise a server-prepared one (720p preferred). Never auto-selects a video-only format.
 */
export function pickDefaultFormat(formats) {
  const sorted = sortFormatsForDisplay(formats);
  const direct = sorted.find((f) => isDirectDownload(f) && f.hasAudio);
  if (direct) return direct;
  const prepared = sorted.filter((f) => isPreparedDownload(f) && f.hasAudio);
  return prepared.find((f) => f.quality === '720p') || prepared[0] || null;
}

/**
 * Key for a format within one video response (no list index, so it does not depend on sort order).
 * Includes the render id, because format ids (e.g. YouTube itags) repeat across different videos.
 */
export const formatKey = (format) =>
  [
    format?.id ?? 'x',
    format?.quality ?? 'q',
    format?.requiresRender ? `r:${format?.renderId ?? 'none'}` : 'd',
    format?.hasAudio ? 'a' : 'v',
  ].join('|');

/**
 * Works out the selected format for the current video on every render.
 * - A manual choice is used only if it still exists in this video's formats and is downloadable
 *   (video-only is allowed when chosen manually; the screen warns before downloading it).
 * - Otherwise the automatic default is used, which always has audio (never video-only).
 * Returns { key, format, auto } or null.
 */
export function resolveSelection(formats, manualKey) {
  const list = Array.isArray(formats) ? formats : [];
  if (manualKey) {
    const manual = list.find((f) => formatKey(f) === manualKey && isDownloadable(f));
    if (manual) return { key: manualKey, format: manual, auto: false };
  }
  const best = pickDefaultFormat(list);
  if (!best || !best.hasAudio || !isDownloadable(best)) return null;
  return { key: formatKey(best), format: best, auto: true };
}
