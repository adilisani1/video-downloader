// Pure sharing preconditions (unit-tested).

/** Why a video cannot be shared, or null when it can. */
export function getShareBlockReason({ available, fileUri, exists }) {
  if (!available) return 'Sharing is not available on this device.';
  if (!fileUri) return 'This video has no local file to share.';
  if (!exists) return 'The video file was not found on this device.';
  return null;
}
