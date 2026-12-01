// Validation of downloaded files and classification of download errors.
// No React / Expo imports (unit-tested).

/** Detects the container from the first bytes of a file: 'mp4' (ISO BMFF / MOV), 'webm', or null. */
export function detectVideoContainer(bytes) {
  if (!bytes || bytes.length < 8) return null;
  const ascii = String.fromCharCode(bytes[4], bytes[5], bytes[6], bytes[7]);
  if (['ftyp', 'moov', 'mdat', 'free', 'wide', 'skip'].includes(ascii)) return 'mp4';
  if (bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3) return 'webm';
  return null;
}

/**
 * Validates a finished download.
 * @param {{ exists: boolean, size: number|null, expectedSize?: number|null, header?: Uint8Array|null }} info
 */
export function validateDownloadedFile({ exists, size, expectedSize, header }) {
  if (!exists) return { valid: false, reason: 'The downloaded file was not saved.' };
  if (!Number.isFinite(size) || size <= 0) return { valid: false, reason: 'The downloaded file is empty.' };
  if (Number.isFinite(expectedSize) && expectedSize > 0 && size !== expectedSize) {
    return { valid: false, reason: 'The download is incomplete. Please try again.' };
  }
  if (!detectVideoContainer(header)) {
    return { valid: false, reason: 'The downloaded file is not a playable video.' };
  }
  return { valid: true, reason: null };
}

/** Extra space kept free on the device, in bytes. */
export const STORAGE_SAFETY_MARGIN = 50 * 1024 * 1024;

/** True when there is not enough free space for a file of known size. */
export function lacksStorage(availableBytes, requiredBytes) {
  if (!Number.isFinite(availableBytes) || !Number.isFinite(requiredBytes) || requiredBytes <= 0) return false;
  return availableBytes < requiredBytes + STORAGE_SAFETY_MARGIN;
}

/** Converts a native download error into a short user-facing message. */
export function describeDownloadError(error) {
  const message = String(error instanceof Error ? error.message : error?.message ?? error ?? '');
  const reason = message
    .replace(/(https?|wss?|file|content):\/\/\S+/gi, '[link]')
    .replace(/^Unable to download a file:\s*/i, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 120);
  const status = message.match(/\b(?:HTTP|status:?)\s*(\d{3})\b/i)?.[1];

  if (status === '401' || status === '403' || status === '410') {
    return 'The download link has expired. Fetch the video again and retry.';
  }
  if (status === '404') return 'The video file is no longer available.';
  if (status === '503') return 'The video server is temporarily unavailable. Please try again in a few minutes.';
  if (status && status.startsWith('5')) return 'The video server had a problem. Please try again later.';
  if (status) return `The video server refused the download (HTTP ${status}).`;
  if (/ENOSPC|no space|not enough space|insufficient/i.test(message)) {
    return 'Not enough storage space on this device.';
  }
  if (/certificate|CertPath|SSLHandshake|trust anchor|ssl/i.test(message)) {
    return 'A secure connection could not be verified. This network may be blocking or inspecting the download. Try another network (for example mobile data).';
  }
  if (/network|timeout|timed out|unable to resolve|connect|socket|ssl|reset|interrupted/i.test(message)) {
    return 'Network error. Check your connection and try again.';
  }
  return reason ? `The download failed (${reason}). Please try again.` : 'The download failed. Please try again.';
}
