import apiClient, { getApiErrorMessage } from './apiClient';
import { buildDebugDetails, describeNativeError, logStage, safeHost } from '../utils/diagnostics';
import { waitForRender } from '../utils/renderPolling';

const startRender = async (renderId) => (await apiClient.post(`/render/${renderId}/start`)).data.data;
const getRenderStatus = async (renderId) => (await apiClient.get(`/render/${renderId}/status`)).data.data;

/**
 * Asks the backend to prepare (render) a video and waits until it is ready.
 * Resolves { url, size } of the prepared MP4. Cancelling only stops waiting here:
 * the provider has no cancel operation, so the remote job may still finish and then expire.
 */
export async function prepareVideo(renderId, { onProgress, signal }) {
  let lastStatus = null;
  const track = (fetcher, label) => async (id) => {
    const job = await fetcher(id);
    if (job?.status !== lastStatus) {
      lastStatus = job?.status;
      logStage('render-status', { via: label, status: job?.status, progress: job?.progress ?? null, error: job?.error ?? null });
    }
    return job;
  };
  try {
    const output = await waitForRender(renderId, {
      start: track(startRender, 'start'),
      getStatus: track(getRenderStatus, 'poll'),
      onProgress,
      signal,
    });
    logStage('render-ready', { outputHost: safeHost(output.url), size: output.size });
    return output;
  } catch (error) {
    if (error?.cancelled) throw error;
    const message = error?.isAxiosError ? getApiErrorMessage(error) : error?.message;
    logStage('render-failed', {
      httpStatus: error?.response?.status ?? null,
      apiCode: error?.response?.data?.error?.code ?? null,
      ...describeNativeError(message),
    });
    throw Object.assign(new Error(message || 'Preparing the video failed.'), {
      debug: buildDebugDetails({
        stage: 'render',
        error: null,
        extra: {
          renderStatus: lastStatus,
          httpStatus: error?.response?.status ?? null,
          apiCode: error?.response?.data?.error?.code ?? null,
          nativeMessage: describeNativeError(message).message || null,
        },
      }),
    });
  }
}
