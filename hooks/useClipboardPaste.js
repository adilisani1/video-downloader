import * as Clipboard from 'expo-clipboard';
import { useCallback } from 'react';

/** Returns a function that resolves to the trimmed clipboard text ('' on failure). */
export default function useClipboardPaste() {
  return useCallback(async () => {
    try {
      return ((await Clipboard.getStringAsync()) || '').trim();
    } catch {
      return '';
    }
  }, []);
}
