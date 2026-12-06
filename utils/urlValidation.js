import { PLATFORMS } from '../constants/platforms';

const PLATFORM_PATTERNS = {
  youtube:
    /^(https?:\/\/)?(www\.|m\.|music\.)?(youtube\.com\/(watch\?(.*&)?v=|shorts\/|embed\/|live\/)[\w-]{11}|youtu\.be\/[\w-]{11})/i,
  instagram: /^(https?:\/\/)?(www\.)?instagram\.com\/(p|reel|reels|tv)\/[\w-]+/i,
  facebook: /^(https?:\/\/)?((www|m|web|mbasic)\.)?(facebook\.com\/(reel\/\d+|share\/(r|v)\/[\w-]+|watch\/?\?(.*&)?v=\d+|[\w.-]+\/videos\/([\w.-]+\/)?\d+)|fb\.watch\/[\w-]+)/i,
};

/** Returns 'youtube' | 'instagram' | 'facebook' | null for a given URL. */
export function detectPlatform(url) {
  const value = (url || '').trim();
  return Object.keys(PLATFORM_PATTERNS).find((id) => PLATFORM_PATTERNS[id].test(value)) || null;
}

/**
 * Validates a URL against the selected platform.
 * Returns { valid: boolean, message: string }.
 */
export function validateVideoUrl(url, selectedPlatform) {
  const value = (url || '').trim();
  if (!value) return { valid: false, message: 'Please enter a video URL.' };

  const detected = detectPlatform(value);
  if (!detected) {
    return { valid: false, message: 'Invalid or unsupported link. Use a YouTube, Instagram or Facebook video URL.' };
  }
  if (selectedPlatform && detected !== selectedPlatform) {
    return { valid: false, message: `This is a ${PLATFORMS[detected].label} link. Select ${PLATFORMS[detected].label} to continue.` };
  }
  return { valid: true, message: '' };
}
