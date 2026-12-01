import { Directory, File, Paths } from 'expo-file-system';

/**
 * Saves a copy of a video's thumbnail inside the app, so history never needs the provider's
 * (often signed and expiring) thumbnail URL. Returns the local file URI, or null on failure.
 */
export async function saveThumbnail(id, url) {
  if (typeof url !== 'string' || !/^https:\/\//i.test(url)) return null;
  try {
    const dir = new Directory(Paths.document, 'thumbnails');
    if (!dir.exists) dir.create({ intermediates: true });
    const file = await File.downloadFileAsync(url, new File(dir, `${id}.jpg`), { idempotent: true });
    return file.exists && file.size > 0 ? file.uri : null;
  } catch {
    return null;
  }
}
