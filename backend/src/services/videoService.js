const renderSettings = require('../config/render');
const config = require('../config/env');
const AppError = require('../utils/AppError');
const creditBudget = require('./creditBudgetInstance');
const { wasNotCharged } = require('./creditBudget');
const { canonicalFacebookUrl, detectPlatform, extractInstagramShortcode, extractYouTubeId } = require('../utils/platform');
const { getFacebookVideoDetails } = require('./providers/facebookService');
const { createTtlCache } = require('../utils/ttlCache');
const { getInstagramPostDetails } = require('./providers/instagramService');
const { getYouTubeVideoDetails } = require('./providers/youtubeService');

// Reusing a recent response avoids spending credits again and keeps the same render ids.
const infoCache = createTtlCache({ ttlMs: renderSettings.videoInfoCacheTtlMs });
const pending = new Map();

/** Cache hits and shared in-flight requests cost nothing; only a real provider call reserves credits. */
async function cached(key, cost, load) {
  const hit = infoCache.get(key);
  if (hit) return hit;
  // Concurrent identical requests share one provider call.
  if (pending.has(key)) return pending.get(key);
  const refund = creditBudget.reserve(cost); // throws a friendly 503 when a limit is reached
  const promise = load()
    .catch((error) => {
      if (wasNotCharged(error)) refund();
      throw error;
    })
    .then((value) => {
      infoCache.set(key, value);
      return value;
    })
    .finally(() => pending.delete(key));
  pending.set(key, promise);
  return promise;
}

/** Fetches normalized video information for a YouTube or Instagram URL. */
async function getVideoInfo(url) {
  const platform = detectPlatform(url);

  if (platform === 'youtube') {
    const videoId = extractYouTubeId(url);
    if (!videoId) throw new AppError('Could not read the YouTube video ID.', 400, 'INVALID_URL');
    return cached(`youtube:${videoId}`, config.credits.costs.youtube, () => getYouTubeVideoDetails(videoId));
  }

  if (platform === 'instagram') {
    const shortcode = extractInstagramShortcode(url);
    if (!shortcode) throw new AppError('Could not read the Instagram post code.', 400, 'INVALID_URL');
    return cached(`instagram:${shortcode}`, config.credits.costs.instagram, () => getInstagramPostDetails(shortcode));
  }

  if (platform === 'facebook') {
    const canonical = canonicalFacebookUrl(url);
    if (!canonical) throw new AppError('Could not read the Facebook video link.', 400, 'INVALID_URL');
    return cached(`facebook:${canonical}`, config.credits.costs.facebook, () => getFacebookVideoDetails(canonical));
  }

  throw new AppError('Unsupported or invalid video URL.', 400, 'UNSUPPORTED_URL');
}

module.exports = { getVideoInfo };
