const AppError = require('../../utils/AppError');
const { hasPlanFormatLimit } = require('./providerErrors');
const { diagnoseRenderConfig, stripUrls, validateRenderConfig } = require('../render/renderUrls');

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const asArray = (value) => (Array.isArray(value) ? value : []);
const asNumber = (value) => {
  const number = typeof value === 'string' ? Number(value) : value;
  return Number.isFinite(number) && number > 0 ? number : null;
};
const asString = (value) => (typeof value === 'string' && value.trim() ? value.trim() : null);

// Facebook's direct progressive files are labelled native_hd / native_sd.
const NATIVE_LABELS = { native_hd: 'HD', native_sd: 'SD' };

/** Quality from the shorter side, so portrait 720x1280 is "720p"; falls back to the label. */
function qualityOf(entry) {
  const height = asNumber(entry.metadata?.height);
  const width = asNumber(entry.metadata?.width);
  const shortSide = height && width ? Math.min(height, width) : height;
  if (shortSide) return `${shortSide}p`;
  const label = asString(entry.label);
  return (label && NATIVE_LABELS[label.toLowerCase()]) || label;
}

/** Duration in seconds from documented metadata fields, or null. */
function durationOf(metadata) {
  const extra = isObject(metadata.additionalData) ? metadata.additionalData : {};
  const seconds = asNumber(extra.length_in_second) ?? asNumber(metadata.duration);
  if (seconds) return Math.round(seconds);
  const ms = asNumber(extra.playable_duration_in_ms);
  return ms ? Math.round(ms / 1000) : null;
}

/**
 * Normalizes a single provider video entry.
 * `renderable` entries come from `renderableVideos`: when they carry a `renderConfig`
 * they need server-side rendering and have no verified direct download URL.
 */
function normalizeFormat(entry, renderable, ctx = {}) {
  if (!isObject(entry)) return null;
  const meta = isObject(entry.metadata) ? entry.metadata : {};
  const requiresRender = Boolean(renderable && isObject(entry.renderConfig));
  const directUrl = asString(entry.url);

  // Signed render URLs stay on the backend; the app only gets an opaque renderId.
  let renderId = null;
  if (requiresRender && typeof ctx.registerRender === 'function') {
    const config = validateRenderConfig(entry.renderConfig);
    if (!config && typeof ctx.onRenderRejected === 'function') {
      ctx.onRenderRejected({ platform: ctx.platform, quality: qualityOf(entry), ...diagnoseRenderConfig(entry.renderConfig) });
    }
    if (config) {
      renderId = ctx.registerRender(config, {
        platform: ctx.platform,
        videoId: ctx.id,
        quality: qualityOf(entry),
        repId: entry.repId != null ? String(entry.repId) : null,
      });
    }
  }

  const format = {
    id: entry.repId != null ? String(entry.repId) : null,
    label: asString(entry.label),
    quality: qualityOf(entry),
    width: asNumber(meta.width),
    height: asNumber(meta.height),
    mimeType: asString(meta.mime_type),
    fileSize: asNumber(meta.content_length),
    hasAudio: meta.has_audio === true,
    requiresRender,
    renderId,
    // renderConfig.executionUrl is NOT treated as a direct MP4 URL.
    downloadUrl: requiresRender ? null : directUrl,
    planLimited: hasPlanFormatLimit(entry),
  };

  // Nothing usable: no direct URL and no render option.
  if (!format.downloadUrl && !format.requiresRender) return null;
  return format;
}

/**
 * Renderable items that came back as errors (documented: { error, code }, e.g. format_too_large,
 * format_unavailable, plan_format_limit). Reported to the user; direct formats are unaffected.
 */
const RENDER_ERROR_MESSAGES = {
  format_too_large: 'This quality with audio is larger than the current plan allows.',
  format_unavailable: 'This quality is not available for this video.',
  plan_format_limit: 'The current plan cannot prepare more qualities in one request.',
};

function normalizeRenderIssue(entry) {
  if (!isObject(entry) || isObject(entry.renderConfig)) return null;
  const code = asString(entry.code);
  if (!code && !entry.error) return null;
  return {
    quality: qualityOf(entry),
    code: code || 'render_unavailable',
    message: RENDER_ERROR_MESSAGES[code] || 'This quality cannot be prepared right now.',
    detail: entry.error ? stripUrls(typeof entry.error === 'string' ? entry.error : entry.error.message) : null,
  };
}

/** Keeps one entry per (quality, hasAudio, requiresRender); prefers a known file size. */
function dedupeFormats(formats) {
  const byKey = new Map();
  for (const format of formats) {
    const key = `${format.quality}|${format.hasAudio}|${format.requiresRender}`;
    const existing = byKey.get(key);
    if (!existing || (!existing.fileSize && format.fileSize)) byKey.set(key, format);
  }
  return [...byKey.values()];
}

/** Complete videos (with audio) first, then by height, highest first. */
function sortFormats(formats) {
  return formats.sort(
    (a, b) => Number(b.hasAudio) - Number(a.hasAudio) || (b.height || 0) - (a.height || 0)
  );
}

/**
 * Normalizes a provider payload of the shape
 * { error, metadata: { title, thumbnailUrl }, contents: [{ videos, audios, renderableVideos }] }.
 */
function normalizeVideoDetails(data, { platform, id }, { registerRender, onRenderRejected } = {}) {
  if (!isObject(data) || !Array.isArray(data.contents)) {
    throw new AppError('The video service returned an unexpected response.', 502, 'MALFORMED_PROVIDER_RESPONSE');
  }

  const contents = data.contents.filter(isObject);
  const ctx = { platform, id, registerRender, onRenderRejected };
  const rawFormats = contents.flatMap((content) => [
    ...asArray(content.videos).map((entry) => normalizeFormat(entry, false, ctx)),
    ...asArray(content.renderableVideos).map((entry) => normalizeFormat(entry, true, ctx)),
  ]);
  const renderIssues = contents
    .flatMap((content) => asArray(content.renderableVideos).map(normalizeRenderIssue))
    .filter(Boolean);
  const formats = sortFormats(dedupeFormats(rawFormats.filter(Boolean)));
  const audioTrackCount = contents.reduce((sum, content) => sum + asArray(content.audios).length, 0);

  if (formats.length === 0) {
    const reason = renderIssues[0]?.message;
    throw new AppError(
      reason ? `No downloadable formats: ${reason}` : 'No downloadable video formats are available for this link.',
      422,
      'NO_FORMATS'
    );
  }

  const metadata = isObject(data.metadata) ? data.metadata : {};

  return {
    platform,
    id,
    title: asString(metadata.title),
    thumbnail: asString(metadata.thumbnailUrl),
    duration: durationOf(metadata),
    hasCompleteVideo: formats.some((f) => f.hasAudio && f.downloadUrl),
    separateAudioTracks: audioTrackCount,
    formats,
    renderIssues,
  };
}

module.exports = { normalizeVideoDetails, normalizeFormat, dedupeFormats, durationOf };
