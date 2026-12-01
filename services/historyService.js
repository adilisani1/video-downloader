import AsyncStorage from '@react-native-async-storage/async-storage';
import { Directory, Paths } from 'expo-file-system';
import { HISTORY_STORAGE_KEY, parseHistory, referencedFileNames } from '../utils/historyStorage';
import { localFileExists } from './downloadService';

/** Loads and sanitizes saved history. Never throws: storage problems return an empty history. */
export async function loadHistory() {
  try {
    const raw = await AsyncStorage.getItem(HISTORY_STORAGE_KEY);
    return parseHistory(raw, { fileExists: localFileExists });
  } catch {
    return { records: [], status: 'unavailable' };
  }
}

export async function saveHistory(serialized) {
  try {
    await AsyncStorage.setItem(HISTORY_STORAGE_KEY, serialized);
    return true;
  } catch {
    return false;
  }
}

/**
 * Deletes leftover files (for example a partial download from a session that closed mid-download).
 * Only files in the app's own videos/ and thumbnails/ folders that no saved record references are removed.
 * Completed videos are always referenced, so they are never deleted here; Gallery copies are untouched.
 */
export function cleanupOrphanFiles(records, { status, protectedFileNames } = {}) {
  // Only clean up when history was read successfully. Corrupted, unsupported, unreadable or missing
  // history must never cause downloaded videos to be deleted.
  if (status !== 'ok') return 0;
  const keep = referencedFileNames(records);
  for (const name of protectedFileNames || []) keep.add(name);
  let removed = 0;
  for (const name of ['videos', 'thumbnails']) {
    try {
      const dir = new Directory(Paths.document, name);
      if (!dir.exists) continue;
      for (const entry of dir.list()) {
        if (entry instanceof Directory) continue;
        if (!keep.has(entry.name)) {
          entry.delete();
          removed += 1;
        }
      }
    } catch {
      // Ignore cleanup problems; they never block the app.
    }
  }
  return removed;
}
