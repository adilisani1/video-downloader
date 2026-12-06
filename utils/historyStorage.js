// Versioned, sanitized download history. No React / Expo imports (unit-tested).
import { makeDownloadKey } from './downloadState.js';

export const HISTORY_STORAGE_KEY = 'video-downloader/history';
export const HISTORY_SCHEMA_VERSION = 1;
export const MAX_HISTORY_RECORDS = 500;

export const INTERRUPTED_MESSAGE =
  'This download was interrupted when the app closed. Fetch the video again on Home to download it.';

const PLATFORMS = ['youtube', 'instagram', 'facebook'];
const STATUSES = ['queued', 'preparing', 'downloading', 'completed', 'failed', 'cancelled'];
const ACTIVE = ['queued', 'preparing', 'downloading'];

const str = (v, max = 300) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : null);
const num = (v) => (Number.isFinite(v) && v >= 0 ? v : null);

/** Only app-local file:// references are kept (never remote URLs, never path traversal). */
export const isLocalFileUri = (v) => typeof v === 'string' && /^file:\/\//i.test(v) && !v.includes('..');

/**
 * Persistable fields only. Signed media URLs, render ids, progress and debug data are never stored.
 */
export function toStoredRecord(record) {
  return {
    id: record.id,
    key: record.key,
    platform: record.platform,
    videoId: record.videoId ?? null,
    title: record.title ?? null,
    thumbnailUri: isLocalFileUri(record.thumbnailUri) ? record.thumbnailUri : null,
    quality: record.quality ?? null,
    mimeType: record.mimeType ?? null,
    hasAudio: Boolean(record.hasAudio),
    fileSize: num(record.fileSize),
    fileUri: isLocalFileUri(record.fileUri) ? record.fileUri : null,
    status: record.status,
    error: record.error ?? null,
    interrupted: Boolean(record.interrupted),
    createdAt: num(record.createdAt),
    completedAt: num(record.completedAt),
    galleryStatus: record.galleryStatus === 'saved' || record.galleryStatus === 'failed' ? record.galleryStatus : null,
    galleryInAlbum: Boolean(record.galleryInAlbum),
  };
}

/**
 * Applies the record limit without ever dropping a completed download: dropping one would orphan its
 * video file, which startup cleanup would then delete. Only the oldest non-completed records are trimmed.
 */
export function limitRecords(records, max = MAX_HISTORY_RECORDS) {
  if (records.length <= max) return records;
  const completed = records.filter((r) => r?.status === 'completed').length;
  let room = Math.max(0, max - completed);
  return records.filter((r) => {
    if (r?.status === 'completed') return true;
    if (room > 0) {
      room -= 1;
      return true;
    }
    return false;
  });
}

/** Serializes the current downloads. The string is stable, so unchanged history is not rewritten. */
export function serializeHistory(downloads) {
  const records = limitRecords(
    (Array.isArray(downloads) ? downloads : []).filter((d) => d && typeof d.id === 'string' && STATUSES.includes(d.status))
  ).map(toStoredRecord);
  return JSON.stringify({ version: HISTORY_SCHEMA_VERSION, records });
}

/** Rebuilds a full in-memory record from a stored one (or returns null if it is invalid). */
function restoreRecord(raw, { fileExists }) {
  if (!raw || typeof raw !== 'object') return null;
  const id = str(raw.id, 100);
  const platform = PLATFORMS.includes(raw.platform) ? raw.platform : null;
  let status = STATUSES.includes(raw.status) ? raw.status : null;
  if (!id || !platform || !status) return null;

  const record = {
    id,
    platform,
    videoId: str(raw.videoId, 100),
    title: str(raw.title),
    thumbnail: null,
    thumbnailUri: isLocalFileUri(raw.thumbnailUri) ? raw.thumbnailUri : null,
    formatId: null,
    quality: str(raw.quality, 20),
    mimeType: str(raw.mimeType, 100),
    hasAudio: Boolean(raw.hasAudio),
    expectedSize: null,
    // Never restored: signed URLs and render ids from a previous session are stale.
    url: null,
    renderId: null,
    renderProgress: null,
    status,
    bytesWritten: 0,
    totalBytes: num(raw.fileSize),
    fileUri: isLocalFileUri(raw.fileUri) ? raw.fileUri : null,
    fileSize: num(raw.fileSize),
    fileMissing: false,
    error: str(raw.error, 300),
    interrupted: Boolean(raw.interrupted),
    debug: null,
    createdAt: num(raw.createdAt) ?? 0,
    completedAt: num(raw.completedAt),
    galleryStatus: raw.galleryStatus === 'saved' || raw.galleryStatus === 'failed' ? raw.galleryStatus : null,
    galleryError: null,
    galleryInAlbum: Boolean(raw.galleryInAlbum),
  };
  record.key = str(raw.key, 200) || makeDownloadKey({ platform, videoId: record.videoId, quality: record.quality });

  if (ACTIVE.includes(status)) {
    // Never restart automatically: the app closed mid-download.
    Object.assign(record, { status: 'failed', interrupted: true, error: INTERRUPTED_MESSAGE, fileUri: null });
  } else if (status === 'completed') {
    record.bytesWritten = record.fileSize ?? 0;
    if (!record.fileUri || !fileExists(record.fileUri)) record.fileMissing = true;
  } else {
    record.fileUri = null;
  }
  return record;
}

/**
 * Parses stored history safely. Corrupted data, unknown versions and invalid records are ignored.
 * Duplicates are removed (same id; and for completed downloads, same video + quality, newest kept).
 */
export function parseHistory(raw, { fileExists = () => true } = {}) {
  let data;
  try {
    data = typeof raw === 'string' ? JSON.parse(raw) : null;
  } catch {
    return { records: [], status: 'corrupted' };
  }
  if (!data || typeof data !== 'object') return { records: [], status: raw ? 'corrupted' : 'empty' };
  if (data.version !== HISTORY_SCHEMA_VERSION || !Array.isArray(data.records)) {
    return { records: [], status: 'unsupported' };
  }

  const seenIds = new Set();
  const completedByKey = new Map();
  const records = [];
  for (const item of limitRecords(data.records)) {
    const record = restoreRecord(item, { fileExists });
    if (!record || seenIds.has(record.id)) continue;
    seenIds.add(record.id);
    if (record.status === 'completed') {
      const existing = completedByKey.get(record.key);
      if (existing) {
        if ((record.completedAt ?? 0) > (existing.completedAt ?? 0)) {
          records[records.indexOf(existing)] = record;
          completedByKey.set(record.key, record);
        }
        continue;
      }
      completedByKey.set(record.key, record);
    }
    records.push(record);
  }
  // Every file named anywhere in the stored data (even in skipped or duplicate records) is protected
  // from cleanup, so a bad record can never cause a completed video to be deleted.
  return { records, status: 'ok', protectedFileNames: referencedFileNames(data.records.filter((r) => r && typeof r === 'object')) };
}

/** File names that are still referenced by restored records (used to clean up leftovers). */
export function referencedFileNames(records) {
  const names = new Set();
  for (const r of records) {
    for (const uri of [r.fileUri, r.thumbnailUri]) {
      if (isLocalFileUri(uri)) names.add(decodeURIComponent(uri.split('/').pop()));
    }
  }
  return names;
}
