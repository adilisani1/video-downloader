import { Directory, File, FileMode, Paths } from 'expo-file-system';
import { buildDebugDetails, describeNativeError, logStage, safeHost } from '../utils/diagnostics';
import { buildFileName } from '../utils/fileNames';
import { describeDownloadError, lacksStorage, validateDownloadedFile } from '../utils/fileValidation';

const VIDEO_DIR_NAME = 'videos';

/** App-private persistent folder for downloaded videos. */
function getVideoDirectory() {
  const directory = new Directory(Paths.document, VIDEO_DIR_NAME);
  if (!directory.exists) directory.create({ intermediates: true });
  return directory;
}

function readHeader(file, length = 16) {
  let handle;
  try {
    handle = file.open(FileMode.ReadOnly);
    return handle.readBytesSync(length);
  } catch {
    return null;
  } finally {
    handle?.close();
  }
}

/** Deletes a file if it exists; never throws. */
export function deleteFileSafely(fileOrUri) {
  try {
    const file = typeof fileOrUri === 'string' ? new File(fileOrUri) : fileOrUri;
    if (file?.exists) file.delete();
  } catch {
    // Ignore: nothing useful to do if cleanup fails.
  }
}

/**
 * Starts a real download and returns a controller.
 * `onProgress({ bytesWritten, totalBytes })` reports actual bytes from the native task.
 * `promise` resolves with { uri, size } after validation, or rejects with a user-facing Error
 * (`error.cancelled === true` when the user cancelled).
 */
export function startFileDownload(record, { onProgress }) {
  let cancelled = false;
  let task = null;
  let file = null;

  // Latest real progress, kept for debug details if the download fails.
  let receivedBytes = 0;
  let reportedTotal = null;
  const failWith = (message, stage, error, extra) =>
    Object.assign(new Error(message), {
      debug: buildDebugDetails({
        stage,
        error,
        url: record.url,
        expectedSize: record.expectedSize,
        receivedBytes,
        totalBytes: reportedTotal,
        extra,
      }),
    });

  const promise = (async () => {
    const host = safeHost(record.url);
    logStage('download-start', { id: record.id, host, expectedSize: record.expectedSize ?? null, prepared: Boolean(record.renderId) });
    if (lacksStorage(Paths.availableDiskSpace, record.expectedSize)) {
      logStage('download-failed', { id: record.id, stage: 'storage-check', available: Paths.availableDiskSpace });
      throw failWith('Not enough storage space on this device.', 'storage-check', null, {
        availableBytes: Paths.availableDiskSpace,
      });
    }

    // Total size reported by the server (Content-Length), used to detect truncated files.
    let lastTotal = null;
    let firstProgressLogged = false;
    try {
      file = new File(getVideoDirectory(), buildFileName(record));
    } catch (error) {
      throw failWith('Could not prepare the download folder.', 'create-file', error);
    }
    try {
      task = File.createDownloadTask(record.url, file, {
      onProgress: ({ bytesWritten, totalBytes }) => {
        if (!firstProgressLogged) {
          firstProgressLogged = true;
          logStage('download-response', { id: record.id, host, totalBytes });
        }
        if (totalBytes > 0) lastTotal = totalBytes;
        receivedBytes = bytesWritten;
        reportedTotal = totalBytes;
        onProgress?.({ bytesWritten, totalBytes: totalBytes > 0 ? totalBytes : null });
      },
      });
    } catch (error) {
      deleteFileSafely(file);
      throw failWith(describeDownloadError(error), 'create-task', error);
    }

    try {
      const downloaded = await task.downloadAsync();
      if (!downloaded) throw Object.assign(new Error('The download was interrupted (paused or empty result).'), { name: 'NullResult' });
      file = downloaded;
    } catch (error) {
      deleteFileSafely(file);
      if (cancelled) throw Object.assign(new Error('Cancelled'), { cancelled: true });
      logStage('download-failed', { id: record.id, stage: 'native-download', host, ...describeNativeError(error) });
      throw failWith(describeDownloadError(error), 'native-download', error, { taskState: task?.state ?? null });
    } finally {
      task?.release?.();
    }

    const size = file.size;
    const check = validateDownloadedFile({
      exists: file.exists,
      size,
      expectedSize: lastTotal ?? record.expectedSize,
      header: readHeader(file),
    });
    if (!check.valid) {
      logStage('download-failed', { id: record.id, stage: 'validation', host, size, expectedSize: lastTotal ?? record.expectedSize ?? null, reason: check.reason });
      deleteFileSafely(file);
      throw failWith(check.reason, 'validation', null, { savedSize: size, validationReason: check.reason });
    }
    logStage('download-complete', { id: record.id, host, size });
    return { uri: file.uri, size };
  })();

  return {
    promise,
    cancel() {
      cancelled = true;
      task?.cancel();
    },
  };
}

/** True when the local file exists and is non-empty. */
export function localFileExists(uri) {
  try {
    const file = new File(uri);
    return file.exists && file.size > 0;
  } catch {
    return false;
  }
}
