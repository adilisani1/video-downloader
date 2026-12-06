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

/** Resolution from the label ("720p"), else the shorter side; "HD"/"SD" labels count as 720/480. Null if unknown. */
export function resolutionOf(format) {
  const match = String(format?.quality || '').match(/^(\d{3,4})p$/i);
  if (match) return Number(match[1]);
  const h = Number(format?.height);
  const w = Number(format?.width);
  if (h > 0 && w > 0) return Math.min(h, w);
  if (h > 0) return h;
  const label = String(format?.quality || '').toUpperCase();
  if (label === 'HD') return 720;
  if (label === 'SD') return 480;
  return null;
}

/** Direct before prepared, MP4 before other containers. */
const preference = (f) => (isDirectDownload(f) ? 2 : 0) + (isMp4(f) ? 1 : 0);

/** Highest resolution in the range wins; on equal resolution the direct (then MP4) one. */
function bestIn(candidates, min, max) {
  return (
    candidates
      .filter((f) => f.res !== null && f.res > min && f.res <= max)
      .sort((a, b) => b.res - a.res || preference(b.format) - preference(a.format))[0]?.format || null
  );
}

/**
 * The quality options shown to users: at most two downloadable formats WITH audio, targeting 720p and 480p.
 * - Higher option: the best format above 480p and up to 720p; if none, the smallest one above 720p.
 * - Lower option: the best format at or below 480p.
 * Video-only formats are never offered. Labels stay the real resolution (a 360p file is shown as 360p).
 * Ordered highest first, so the 720p option is the default when it exists.
 */
export function selectQualityOptions(formats) {
  const candidates = (Array.isArray(formats) ? formats : [])
    .filter((f) => f?.hasAudio && isDownloadable(f))
    .map((format) => ({ format, res: resolutionOf(format) }));
  const above720 = candidates
    .filter((c) => c.res !== null && c.res > 720)
    .sort((a, b) => a.res - b.res || preference(b.format) - preference(a.format))[0]?.format || null;
  const high = bestIn(candidates, 480, 720) || above720;
  const low = bestIn(candidates, 0, 480);
  const options = [high, low].filter(Boolean);
  // Unknown resolution only when nothing else is usable.
  if (options.length === 0) {
    const unknown = candidates.filter((c) => c.res === null).map((c) => c.format);
    unknown.sort((a, b) => preference(b) - preference(a));
    return unknown.slice(0, 2);
  }
  return options;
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
 * - A manual choice is used only if it is still one of the offered quality options.
 * - Otherwise the first option (720p when available) is used. Options always have audio.
 * Returns { key, format, auto } or null.
 */
export function resolveSelection(formats, manualKey) {
  const options = selectQualityOptions(formats);
  if (manualKey) {
    const manual = options.find((f) => formatKey(f) === manualKey);
    if (manual) return { key: manualKey, format: manual, auto: false };
  }
  const best = options[0];
  if (!best) return null;
  return { key: formatKey(best), format: best, auto: true };
}
