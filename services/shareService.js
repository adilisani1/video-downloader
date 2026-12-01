import * as Sharing from 'expo-sharing';
import { getShareBlockReason } from '../utils/shareCheck';
import { localFileExists } from './downloadService';

/**
 * Opens the native share sheet with the downloaded MP4 file itself (no upload, no URL).
 * Returns { ok: true } or { ok: false, reason }.
 */
export async function shareVideoFile(fileUri, { title, mimeType } = {}) {
  let available = false;
  try {
    available = await Sharing.isAvailableAsync();
  } catch {
    available = false;
  }
  const reason = getShareBlockReason({ available, fileUri, exists: Boolean(fileUri) && localFileExists(fileUri) });
  if (reason) return { ok: false, reason };

  try {
    await Sharing.shareAsync(fileUri, {
      mimeType: mimeType?.split(';')[0] || 'video/mp4',
      dialogTitle: title ? `Share "${title}"` : 'Share video',
    });
    return { ok: true }; // Closing the share sheet without choosing an app is not an error.
  } catch {
    return { ok: false, reason: 'Could not open the share sheet. Please try again.' };
  }
}
