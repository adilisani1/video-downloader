import { File } from 'expo-file-system';
import { Album, Asset, requestPermissionsAsync } from 'expo-media-library';
import { GALLERY_ALBUM_NAME } from '../utils/galleryState';

const permissionError = () => Object.assign(new Error('Permission denied'), { code: 'PERMISSION_DENIED' });

async function requestAccess() {
  // Video read access lets us find/create the app album. Fall back to write-only saving.
  try {
    const full = await requestPermissionsAsync(false, ['video']);
    if (full.granted) return 'full';
  } catch {
    // Not available (for example in Expo Go): try write-only below.
  }
  const writeOnly = await requestPermissionsAsync(true);
  if (writeOnly.granted) return 'writeOnly';
  throw permissionError();
}

/**
 * Copies a downloaded video into the device gallery, in the "Video Downloader" album when possible.
 * The app's local file is kept for in-app playback.
 * @returns {Promise<{ inAlbum: boolean }>}
 */
export async function saveVideoToGallery(fileUri) {
  const file = new File(fileUri);
  if (!file.exists || !file.size) {
    throw Object.assign(new Error('File missing'), { code: 'FILE_MISSING' });
  }

  const access = await requestAccess();

  if (access === 'full') {
    try {
      const album = await Album.get(GALLERY_ALBUM_NAME);
      if (album) {
        await Asset.create(file.uri, album);
      } else {
        // moveAssets = false: copy, so the app's own file stays in place.
        await Album.create(GALLERY_ALBUM_NAME, [file.uri], false);
      }
      return { inAlbum: true };
    } catch {
      // Album handling failed: still try a plain gallery save below.
    }
  }

  await Asset.create(file.uri);
  return { inAlbum: false };
}
