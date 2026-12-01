const PLATFORM_PATTERNS = {
  youtube:
    /^(https?:\/\/)?(www\.|m\.|music\.)?(youtube\.com\/(watch\?(.*&)?v=|shorts\/|embed\/|live\/)[\w-]{11}|youtu\.be\/[\w-]{11})/i,
  instagram: /^(https?:\/\/)?(www\.)?instagram\.com\/(p|reel|reels|tv)\/[\w-]+/i,
};

const SUPPORTED_PLATFORMS = Object.keys(PLATFORM_PATTERNS);

/** Returns 'youtube' | 'instagram' | null. */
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

module.exports = { SUPPORTED_PLATFORMS, detectPlatform, extractYouTubeId, extractInstagramShortcode };
