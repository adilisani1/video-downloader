// Download records and state transitions. No React / Expo imports (unit-tested).

export const STATUS = {
  QUEUED: 'queued',
  PREPARING: 'preparing',
  DOWNLOADING: 'downloading',
  COMPLETED: 'completed',
  FAILED: 'failed',
  CANCELLED: 'cancelled',
};

/** Same video + same format = same download. */
export const makeDownloadKey = ({ platform, videoId, formatId, quality }) =>
  `${platform}:${videoId}:${formatId ?? quality ?? 'default'}`;

/** Returns an existing record that blocks starting the same download again (active or completed). */
export function findBlockingDuplicate(downloads, key) {
  return (
    downloads.find(
      (d) =>
        d.key === key &&
        [STATUS.QUEUED, STATUS.PREPARING, STATUS.DOWNLOADING, STATUS.COMPLETED].includes(d.status) &&
        // A completed record whose file is gone does not block downloading it again.
        !(d.status === STATUS.COMPLETED && d.fileMissing)
    ) || null
  );
}

/** Percentage 0-100 from real bytes, or null when the total size is unknown. */
export function progressPercent({ bytesWritten, totalBytes }) {
  if (!Number.isFinite(totalBytes) || totalBytes <= 0 || !Number.isFinite(bytesWritten)) return null;
  return Math.min(100, Math.max(0, Math.floor((bytesWritten / totalBytes) * 100)));
}

export function createDownloadRecord({ info, format, now = Date.now(), id }) {
  const record = {
    id: id || `${now}-${Math.floor(Math.random() * 1e9).toString(36)}`,
    platform: info.platform,
    videoId: info.id,
    title: info.title || null,
    thumbnail: info.thumbnail || null,
    formatId: format.id ?? null,
    quality: format.quality || format.label || null,
    mimeType: format.mimeType || null,
    hasAudio: Boolean(format.hasAudio),
    expectedSize: Number.isFinite(format.fileSize) ? format.fileSize : null,
    // Signed media URL: kept in memory only, never logged or displayed.
    // For server-prepared formats it is set only after the backend reports the render as done.
    url: format.requiresRender ? null : format.downloadUrl,
    renderId: format.requiresRender ? format.renderId || null : null,
    // Server preparation progress (0-100 from the provider), separate from download bytes.
    renderProgress: null,
    status: STATUS.QUEUED,
    bytesWritten: 0,
    totalBytes: Number.isFinite(format.fileSize) ? format.fileSize : null,
    fileUri: null,
    fileSize: null,
    error: null,
    createdAt: now,
    completedAt: null,
    // Gallery export is tracked separately: a failed export never fails the download.
    galleryStatus: null,
    galleryError: null,
    galleryInAlbum: false,
  };
  record.key = makeDownloadKey(record);
  return record;
}

const update = (state, id, changes) => state.map((d) => (d.id === id ? { ...d, ...changes } : d));

export function downloadReducer(state, action) {
  switch (action.type) {
    case 'ADD':
      return [action.record, ...state];
    case 'PREPARE':
      return update(state, action.id, { status: STATUS.PREPARING, renderProgress: null, error: null });
    case 'RENDER_PROGRESS':
      return update(state, action.id, {
        renderProgress: Number.isFinite(action.progress) ? Math.max(0, Math.min(100, Math.round(action.progress))) : null,
      });
    case 'RENDER_READY': {
      const size = Number.isFinite(action.size) && action.size > 0 ? action.size : null;
      return update(state, action.id, {
        url: action.url,
        renderProgress: 100,
        expectedSize: size,
        totalBytes: size,
        bytesWritten: 0,
      });
    }
    case 'START':
      return update(state, action.id, { status: STATUS.DOWNLOADING, error: null });
    case 'PROGRESS': {
      const changes = { bytesWritten: action.bytesWritten };
      if (Number.isFinite(action.totalBytes) && action.totalBytes > 0) changes.totalBytes = action.totalBytes;
      return update(state, action.id, changes);
    }
    case 'COMPLETE':
      return update(state, action.id, {
        status: STATUS.COMPLETED,
        fileUri: action.fileUri,
        fileSize: action.fileSize,
        bytesWritten: action.fileSize,
        totalBytes: action.fileSize,
        completedAt: action.now ?? Date.now(),
        error: null,
      });
    case 'FAIL':
      return update(state, action.id, { status: STATUS.FAILED, error: action.error, debug: action.debug ?? null, fileUri: null });
    case 'CANCEL':
      return update(state, action.id, { status: STATUS.CANCELLED, error: null, fileUri: null });
    case 'RETRY': {
      const record = state.find((d) => d.id === action.id);
      return update(state, action.id, {
        status: STATUS.QUEUED,
        error: null,
        debug: null,
        bytesWritten: 0,
        // Prepared videos are prepared again (the backend re-attaches or restarts the job).
        ...(record?.renderId ? { url: null, renderProgress: null, expectedSize: null } : {}),
        totalBytes: state.find((d) => d.id === action.id)?.expectedSize ?? null,
        fileUri: null,
      });
    }
    case 'GALLERY_SAVING':
      return update(state, action.id, { galleryStatus: 'saving', galleryError: null });
    case 'GALLERY_SAVED':
      return update(state, action.id, { galleryStatus: 'saved', galleryError: null, galleryInAlbum: Boolean(action.inAlbum) });
    case 'GALLERY_FAILED':
      return update(state, action.id, { galleryStatus: 'failed', galleryError: action.error });
    case 'FILE_MISSING':
      return update(state, action.id, { fileMissing: true });
    case 'HYDRATE': {
      // Restored records are added after anything created this session; ids are never duplicated.
      const ids = new Set(state.map((d) => d.id));
      return [...state, ...action.records.filter((r) => !ids.has(r.id))];
    }
    case 'THUMBNAIL_SAVED':
      return update(state, action.id, { thumbnailUri: action.thumbnailUri });
    case 'REMOVE':
      return state.filter((d) => d.id !== action.id);
    default:
      return state;
  }
}
