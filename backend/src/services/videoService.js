const renderSettings = require('../config/render');
const config = require('../config/env');
const AppError = require('../utils/AppError');
const creditBudget = require('./creditBudgetInstance');
const { wasNotCharged } = require('./creditBudget');
const { createProviderGuard } = require('./providerGuard');
const { canonicalFacebookUrl, detectPlatform, extractInstagramShortcode, extractYouTubeId } = require('../utils/platform');
const { getFacebookVideoDetails } = require('./providers/facebookService');
const { createTtlCache } = require('../utils/ttlCache');
const { getInstagramPostDetails } = require('./providers/instagramService');
const { getYouTubeVideoDetails } = require('./providers/youtubeService');

// Reusing a recent response avoids spending credits again and keeps the same render ids.
const infoCache = createTtlCache({ ttlMs: renderSettings.videoInfoCacheTtlMs });
// Recent definite failures for a link, so repeated taps do not spend credits again.
const failureCache = createTtlCache({ ttlMs: 5 * 60 * 1000 });
const FAILURE_TTL_MS = {
  VIDEO_UNAVAILABLE: 5 * 60 * 1000,
  VIDEO_NOT_FOUND: 5 * 60 * 1000,
  VIDEO_SIGNIN_REQUIRED: 5 * 60 * 1000,
  VIDEO_AGE_RESTRICTED: 5 * 60 * 1000,
  PROVIDER_BLOCKED: 2 * 60 * 1000,
};
const pending = new Map();

const log = (event, details) => {
  if (process.env.NODE_ENV === 'test') return;
  console.info(`[provider:${event}]`, JSON.stringify(details));
};

const guards = Object.fromEntries(
  ['youtube', 'instagram', 'facebook'].map((platform) => [
    platform,
    createProviderGuard({ name: platform, reserve: (cost) => creditBudget.reserve(cost), wasNotCharged, log }),
  ])
);

/**
 * Cache hits, remembered failures and shared in-flight requests cost nothing; only real provider
 * calls reserve credits, and the guard limits retries and pauses a failing platform.
 */
async function cached(platform, key, cost, load) {
  const hit = infoCache.get(key);
  if (hit) return hit;
  const failed = failureCache.get(key);
  if (failed && failed.until > Date.now()) {
    throw new AppError(failed.message, failed.statusCode, failed.code);
  }
  // Concurrent identical requests share one provider call.
  if (pending.has(key)) return pending.get(key);

  const promise = guards[platform]
    .run(cost, load)
    .then((value) => {
      infoCache.set(key, value);
      return value;
    })
    .catch((error) => {
      const ttl = FAILURE_TTL_MS[error?.code];
      if (ttl) {
        failureCache.set(key, { until: Date.now() + ttl, message: error.message, statusCode: error.statusCode, code: error.code });
      }
      throw error;
    })
    .finally(() => pending.delete(key));
  pending.set(key, promise);
  return promise;
}

/** Fetches normalized video information for a YouTube, Instagram or Facebook URL. */
async function getVideoInfo(url) {
  const platform = detectPlatform(url);

  if (platform === 'youtube') {
    const videoId = extractYouTubeId(url);
    if (!videoId) throw new AppError('Could not read the YouTube video ID.', 400, 'INVALID_URL');
    return cached('youtube', `youtube:${videoId}`, config.credits.costs.youtube, () => getYouTubeVideoDetails(videoId));
  }

  if (platform === 'instagram') {
    const shortcode = extractInstagramShortcode(url);
    if (!shortcode) throw new AppError('Could not read the Instagram post code.', 400, 'INVALID_URL');
    return cached('instagram', `instagram:${shortcode}`, config.credits.costs.instagram, () => getInstagramPostDetails(shortcode));
  }

  if (platform === 'facebook') {
    const canonical = canonicalFacebookUrl(url);
    if (!canonical) throw new AppError('Could not read the Facebook video link.', 400, 'INVALID_URL');
    return cached('facebook', `facebook:${canonical}`, config.credits.costs.facebook, () => getFacebookVideoDetails(canonical));
  }

  throw new AppError('Unsupported or invalid video URL.', 400, 'UNSUPPORTED_URL');
}

module.exports = { getVideoInfo };
