// One-line status text for a download record. No React / Expo imports (unit-tested).
import { progressPercent } from './downloadState.js';

/** Returns { text, tone } describing the record's real state, or null when there is no record. */
export function describeDownloadProgress(record) {
  if (!record) return null;
  const quality = record.quality ? ` (${record.quality})` : '';
  switch (record.status) {
    case 'queued':
      return { text: `Queued${quality}. Track it in Downloads.`, tone: 'info' };
    case 'preparing': {
      const p = Number.isFinite(record.renderProgress) ? ` ${record.renderProgress}%` : '';
      return { text: `Preparing video${quality}...${p}`, tone: 'info' };
    }
    case 'downloading': {
      const p = progressPercent(record);
      return { text: `Downloading${quality}...${p !== null ? ` ${p}%` : ''}`, tone: 'info' };
    }
    case 'completed':
      return { text: `Download complete${quality}. Find it in Files.`, tone: 'success' };
    case 'failed':
      return { text: `Download failed${quality}: ${record.error || 'Unknown error.'}`, tone: 'error' };
    case 'cancelled':
      return { text: `Download cancelled${quality}.`, tone: 'info' };
    default:
      return null;
  }
}
