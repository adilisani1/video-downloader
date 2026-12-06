const PLATFORM_PATTERNS = {
  youtube:
    /^(https?:\/\/)?(www\.|m\.|music\.)?(youtube\.com\/(watch\?(.*&)?v=|shorts\/|embed\/|live\/)[\w-]{11}|youtu\.be\/[\w-]{11})/i,
  instagram: /^(https?:\/\/)?(www\.)?instagram\.com\/(p|reel|reels|tv)\/[\w-]+/i,
  // Reels, shared reel/video links, watch links, page videos and fb.watch short links.
  facebook: /^(https?:\/\/)?((www|m|web|mbasic)\.)?(facebook\.com\/(reel\/\d+|share\/(r|v)\/[\w-]+|watch\/?\?(.*&)?v=\d+|[\w.-]+\/videos\/([\w.-]+\/)?\d+)|fb\.watch\/[\w-]+)/i,
};

const SUPPORTED_PLATFORMS = Object.keys(PLATFORM_PATTERNS);

/** Returns 'youtube' | 'instagram' | 'facebook' | null. */
function detectPlatform(url) {
  const value = String(url || '').trim();
  return SUPPORTED_PLATFORMS.find((id) => PLATFORM_PATTERNS[id].test(value)) || null;
}

const YOUTUBE_ID_PATTERNS = [
  /[?&]v=([\w-]{11})(?:[&#]|$)/i,
  /youtube\.com\/(?:shorts|embed|live)\/([\w-]{11})(?:[/?&#]|$)/i,
  /youtu\.be\/([\w-]{11})(?:[/?&#]|$)/i,
];

/** Extracts the 11-character YouTube video ID, or null. */
function extractYouTubeId(url) {
  const value = String(url || '').trim();
  if (detectPlatform(value) !== 'youtube') return null;
  for (const pattern of YOUTUBE_ID_PATTERNS) {
    const match = value.match(pattern);
    if (match) return match[1];
  }
  return null;
}

/** Extracts the Instagram shortcode from /p/, /reel/, /reels/ or /tv/ URLs, or null. */
function extractInstagramShortcode(url) {
  const value = String(url || '').trim();
  if (detectPlatform(value) !== 'instagram') return null;
  const match = value.match(/instagram\.com\/(?:p|reel|reels|tv)\/([\w-]+)/i);
  return match ? match[1] : null;
}

/**
 * Canonical Facebook URL sent to the provider and used as the cache key: https, one host spelling,
 * no tracking parameters (only `v` is kept for watch links). Returns null for anything else.
 */
function canonicalFacebookUrl(url) {
  let value = String(url || '').trim();
  if (detectPlatform(value) !== 'facebook') return null;
  if (!/^https?:\/\//i.test(value)) value = `https://${value}`;
  let parsed;
  try {
    parsed = new URL(value);
  } catch {
    return null;
  }
  const host = parsed.hostname.toLowerCase();
  if (parsed.username || parsed.password || parsed.port) return null;
  const path = parsed.pathname.replace(/\/+$/, '');
  if (host === 'fb.watch') return `https://fb.watch${path}/`;
  if (!/^((www|m|web|mbasic)\.)?facebook\.com$/.test(host)) return null;
  if (/^\/watch$/i.test(path)) {
    const v = parsed.searchParams.get('v');
    return v && /^\d+$/.test(v) ? `https://www.facebook.com/watch/?v=${v}` : null;
  }
  // Shared links (/share/r/, /share/v/) are kept in the form Facebook issues them, with the trailing slash.
  if (/^\/share\/[rv]\//i.test(path)) return `https://www.facebook.com${path}/`;
  return `https://www.facebook.com${path}`;
}

module.exports = { SUPPORTED_PLATFORMS, detectPlatform, extractYouTubeId, extractInstagramShortcode, canonicalFacebookUrl };
