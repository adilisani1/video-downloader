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
 * The quality options shown to users: up to three downloadable formats WITH audio,
 * targeting about 1080p, 720p and 480p.
 * - 1080p option: the best format above 720p and up to 1080p.
 * - 720p option: the best format above 480p and up to 720p.
 * - 480p option: the best format at or below 480p.
 * If none of these exist, the smallest format above 1080p is offered instead.
 * Video-only formats are never offered. Labels stay the real resolution (a 360p file is shown as 360p).
 * Ordered highest first; the default selection is the 720p option (see defaultOption).
 */
export function selectQualityOptions(formats) {
  const candidates = (Array.isArray(formats) ? formats : [])
    .filter((f) => f?.hasAudio && isDownloadable(f))
    .map((format) => ({ format, res: resolutionOf(format) }));
  const options = [bestIn(candidates, 720, 1080), bestIn(candidates, 480, 720), bestIn(candidates, 0, 480)].filter(Boolean);
  if (options.length > 0) return options;

  const above1080 = candidates
    .filter((c) => c.res !== null && c.res > 1080)
    .sort((a, b) => a.res - b.res || preference(b.format) - preference(a.format))[0]?.format;
  if (above1080) return [above1080];
  // Unknown resolution only when nothing else is usable.
  const unknown = candidates.filter((c) => c.res === null).map((c) => c.format);
  unknown.sort((a, b) => preference(b) - preference(a));
  return unknown.slice(0, 2);
}

/** Default choice: the option in the 481-720 range when present, otherwise the first (highest) option. */
export function defaultOption(options) {
  return options.find((f) => {
    const res = resolutionOf(f);
    return res !== null && res > 480 && res <= 720;
  }) || options[0] || null;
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
 * - Otherwise the 720p option is used (or the highest option when there is no 720p). Options always have audio.
 * Returns { key, format, auto } or null.
 */
export function resolveSelection(formats, manualKey) {
  const options = selectQualityOptions(formats);
  if (manualKey) {
    const manual = options.find((f) => formatKey(f) === manualKey);
    if (manual) return { key: manualKey, format: manual, auto: false };
  }
  const best = defaultOption(options);
  if (!best) return null;
  return { key: formatKey(best), format: best, auto: true };
}
