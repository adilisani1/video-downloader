import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { deleteFileSafely, localFileExists, startFileDownload } from '../services/downloadService';
import { saveVideoToGallery } from '../services/galleryService';
import { cleanupOrphanFiles, loadHistory, saveHistory } from '../services/historyService';
import { shareVideoFile } from '../services/shareService';
import { saveThumbnail } from '../services/thumbnailService';
import { prepareVideo } from '../services/renderService';
import {
  createDownloadRecord,
  downloadReducer,
  findBlockingDuplicate,
  makeDownloadKey,
  STATUS,
} from '../utils/downloadState';
import { getDownloadBlockReason } from '../utils/formatSelection';
import { canSaveToGallery, describeGalleryError } from '../utils/galleryState';
import { serializeHistory } from '../utils/historyStorage';

const DownloadContext = createContext(null);

const PROGRESS_THROTTLE_MS = 250;
const SAVE_DEBOUNCE_MS = 500;

/**
 * Download manager and single source of truth for Home, Downloads, Files and the player.
 * Downloads run one at a time; others wait as "queued". History is persisted (sanitized) in AsyncStorage.
 */
export function DownloadProvider({ children }) {
  const [downloads, dispatch] = useReducer(downloadReducer, []);
  const [hydrated, setHydrated] = useState(false);
  const controllers = useRef(new Map());
  const downloadsRef = useRef(downloads);
  downloadsRef.current = downloads;
  const lastSaved = useRef(null);

  // Restore history once at startup. Saving is blocked until this finishes, so the initial
  // empty state can never overwrite existing history.
  useEffect(() => {
    let active = true;
    loadHistory().then(({ records, status, protectedFileNames }) => {
      if (!active) return;
      cleanupOrphanFiles(records, { status, protectedFileNames });
      dispatch({ type: 'HYDRATE', records });
      lastSaved.current = serializeHistory(records);
      setHydrated(true);
    });
    return () => {
      active = false;
    };
  }, []);

  // Persist sanitized history when it actually changes (progress-only updates do not change it).
  useEffect(() => {
    if (!hydrated) return undefined;
    const serialized = serializeHistory(downloads);
    if (serialized === lastSaved.current) return undefined;
    const timer = setTimeout(() => {
      lastSaved.current = serialized;
      saveHistory(serialized);
    }, SAVE_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [downloads, hydrated]);

  /** Exports a completed download to the gallery. Failures never change the download status. */
  const saveToGallery = useCallback(async (id) => {
    const record = downloadsRef.current.find((d) => d.id === id);
    if (!canSaveToGallery(record)) return;
    // Mark immediately so repeated taps or auto-save cannot create duplicate gallery entries.
    downloadsRef.current = downloadsRef.current.map((d) => (d.id === id ? { ...d, galleryStatus: 'saving' } : d));
    dispatch({ type: 'GALLERY_SAVING', id });
    try {
      const { inAlbum } = await saveVideoToGallery(record.fileUri);
      dispatch({ type: 'GALLERY_SAVED', id, inAlbum });
    } catch (error) {
      if (error?.code === 'FILE_MISSING') dispatch({ type: 'FILE_MISSING', id });
      dispatch({ type: 'GALLERY_FAILED', id, error: describeGalleryError(error) });
    }
  }, []);

  /** Re-checks that a completed download's file still exists. */
  const verifyFile = useCallback((id) => {
    const record = downloadsRef.current.find((d) => d.id === id);
    const exists = Boolean(record?.fileUri) && localFileExists(record.fileUri);
    if (record && !exists) dispatch({ type: 'FILE_MISSING', id });
    return exists;
  }, []);

  const run = useCallback((record) => {
    dispatch({ type: 'START', id: record.id });
    let lastEmit = 0;

    const controller = startFileDownload(record, {
      onProgress: ({ bytesWritten, totalBytes }) => {
        const now = Date.now();
        const done = totalBytes && bytesWritten >= totalBytes;
        if (!done && now - lastEmit < PROGRESS_THROTTLE_MS) return;
        lastEmit = now;
        dispatch({ type: 'PROGRESS', id: record.id, bytesWritten, totalBytes });
      },
    });
    controllers.current.set(record.id, controller);

    controller.promise
      .then(({ uri, size }) => {
        dispatch({ type: 'COMPLETE', id: record.id, fileUri: uri, fileSize: size });
        // Keep the ref in sync before auto-saving to the gallery.
        downloadsRef.current = downloadsRef.current.map((d) =>
          d.id === record.id ? { ...d, status: STATUS.COMPLETED, fileUri: uri, fileSize: size } : d
        );
        saveToGallery(record.id);
        // Keep a local thumbnail copy so history never depends on the provider's expiring URL.
        saveThumbnail(record.id, record.thumbnail).then((thumbnailUri) => {
          if (thumbnailUri) dispatch({ type: 'THUMBNAIL_SAVED', id: record.id, thumbnailUri });
        });
      })
      .catch((error) => {
        if (error?.cancelled) dispatch({ type: 'CANCEL', id: record.id });
        else dispatch({ type: 'FAIL', id: record.id, error: error?.message || 'The download failed.', debug: error?.debug ?? null });
      })
      .finally(() => controllers.current.delete(record.id));
  }, [saveToGallery]);

  /** Server-prepared formats: wait for the backend render, then download the prepared MP4. */
  const prepare = useCallback(
    (record) => {
      dispatch({ type: 'PREPARE', id: record.id });
      const abort = new AbortController();
      controllers.current.set(record.id, { cancel: () => abort.abort() });

      prepareVideo(record.renderId, {
        signal: abort.signal,
        onProgress: (progress) => dispatch({ type: 'RENDER_PROGRESS', id: record.id, progress }),
      })
        .then(({ url, size }) => {
          controllers.current.delete(record.id);
          if (abort.signal.aborted) return;
          dispatch({ type: 'RENDER_READY', id: record.id, url, size });
          const expectedSize = Number.isFinite(size) && size > 0 ? size : null;
          run({ ...record, url, expectedSize, totalBytes: expectedSize });
        })
        .catch((error) => {
          controllers.current.delete(record.id);
          if (error?.cancelled) dispatch({ type: 'CANCEL', id: record.id });
          else dispatch({ type: 'FAIL', id: record.id, error: error?.message || 'Preparing the video failed.', debug: error?.debug ?? null });
        });
    },
    [run]
  );

  // Start the oldest queued item when nothing else is preparing or downloading.
  useEffect(() => {
    if (downloads.some((d) => d.status === STATUS.DOWNLOADING || d.status === STATUS.PREPARING)) return;
    const next = [...downloads].reverse().find((d) => d.status === STATUS.QUEUED);
    if (!next) return;
    if (next.renderId && !next.url) prepare(next);
    else run(next);
  }, [downloads, run, prepare]);

  // Cancel running tasks if the provider unmounts.
  useEffect(() => () => controllers.current.forEach((c) => c.cancel()), []);

  /** Queues a download. Returns { ok: true, record } or { ok: false, reason }. */
  const startDownload = useCallback((info, format) => {
    const blockReason = getDownloadBlockReason(format);
    if (blockReason) return { ok: false, reason: blockReason };

    const key = makeDownloadKey({ platform: info.platform, videoId: info.id, formatId: format.id, quality: format.quality });
    const duplicate = findBlockingDuplicate(downloadsRef.current, key);
    if (duplicate) {
      return {
        ok: false,
        reason:
          duplicate.status === STATUS.COMPLETED
            ? 'This video in this quality is already downloaded.'
            : 'This video is already downloading.',
      };
    }

    const record = createDownloadRecord({ info, format });
    downloadsRef.current = [record, ...downloadsRef.current]; // blocks rapid double taps
    dispatch({ type: 'ADD', record });
    return { ok: true, record };
  }, []);

  const cancelDownload = useCallback((id) => {
    const record = downloadsRef.current.find((d) => d.id === id);
    if (!record) return;
    if (record.status === STATUS.QUEUED) dispatch({ type: 'CANCEL', id });
    else controllers.current.get(id)?.cancel(); // preparing: stops tracking only (no remote cancel exists)
  }, []);

  const retryDownload = useCallback((id) => {
    const record = downloadsRef.current.find((d) => d.id === id);
    if (!record || ![STATUS.FAILED, STATUS.CANCELLED].includes(record.status)) return;
    // Restored or interrupted records have no valid link: they need a fresh fetch on Home.
    if (!record.url && !record.renderId) return;
    if (findBlockingDuplicate(downloadsRef.current.filter((d) => d.id !== id), record.key)) return;
    dispatch({ type: 'RETRY', id });
  }, []);

  /** Removes a record; deletes its file if it was completed. */
  const removeDownload = useCallback((id) => {
    const record = downloadsRef.current.find((d) => d.id === id);
    if (!record) return;
    if ([STATUS.QUEUED, STATUS.PREPARING, STATUS.DOWNLOADING].includes(record.status)) return;
    // Only app-private files are deleted; Gallery copies are never touched.
    if (record.fileUri) deleteFileSafely(record.fileUri);
    if (record.thumbnailUri) deleteFileSafely(record.thumbnailUri);
    dispatch({ type: 'REMOVE', id });
  }, []);

  /** Shares the downloaded file itself through the native share sheet. */
  const shareDownload = useCallback(async (id) => {
    const record = downloadsRef.current.find((d) => d.id === id);
    if (!record) return { ok: false, reason: 'Download not found.' };
    const result = await shareVideoFile(record.fileUri, { title: record.title, mimeType: record.mimeType });
    if (!result.ok && record.fileUri && /not found/i.test(result.reason)) dispatch({ type: 'FILE_MISSING', id });
    return result;
  }, []);

  const value = useMemo(
    () => ({
      downloads,
      hydrated,
      startDownload,
      cancelDownload,
      retryDownload,
      removeDownload,
      saveToGallery,
      verifyFile,
      shareDownload,
    }),
    [downloads, hydrated, startDownload, cancelDownload, retryDownload, removeDownload, saveToGallery, verifyFile, shareDownload]
  );

  return <DownloadContext.Provider value={value}>{children}</DownloadContext.Provider>;
}

export function useDownloads() {
  const context = useContext(DownloadContext);
  if (!context) throw new Error('useDownloads must be used inside DownloadProvider');
  return context;
}
