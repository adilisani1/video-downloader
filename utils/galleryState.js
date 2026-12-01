// Gallery export state helpers. No React / Expo imports (unit-tested).

export const GALLERY = { SAVING: 'saving', SAVED: 'saved', FAILED: 'failed' };

export const GALLERY_ALBUM_NAME = 'Video Downloader';

/** Only completed downloads with a local file that are not already saved/saving can be exported. */
export function canSaveToGallery(record) {
  return (
    Boolean(record) &&
    record.status === 'completed' &&
    Boolean(record.fileUri) &&
    record.galleryStatus !== GALLERY.SAVING &&
    record.galleryStatus !== GALLERY.SAVED
  );
}

/** Converts gallery errors into a short user-facing message. */
export function describeGalleryError(error) {
  if (error?.code === 'PERMISSION_DENIED') {
    return 'Gallery permission was denied. Allow media access in Settings to save videos.';
  }
  if (error?.code === 'FILE_MISSING') return 'The video file is missing, so it could not be saved.';
  const message = String(error?.message || '');
  if (/ENOSPC|no space|not enough space/i.test(message)) return 'Not enough storage to save to the gallery.';
  return 'Could not save the video to the gallery.';
}
