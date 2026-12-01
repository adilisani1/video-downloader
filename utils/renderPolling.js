// Waits for a backend render job by polling its status. No React / Expo imports (unit-tested).

export const RENDER_POLL_INTERVAL_MS = 2000;
export const RENDER_MAX_WAIT_MS = 15 * 60 * 1000;

const ACTIVE = ['not_started', 'pending', 'queued', 'downloading_inputs', 'processing', 'uploading_output'];

const isHttps = (value) => {
  try {
    return new URL(value).protocol === 'https:';
  } catch {
    return false;
  }
};

const abortError = () => Object.assign(new Error('Cancelled'), { cancelled: true });

/**
 * Starts the render and polls until done.
 * Resolves { url, size } only for a validated HTTPS output; rejects with a user-facing Error.
 * Progress is reported only when the provider supplies it (null otherwise).
 */
export async function waitForRender(renderId, {
  start,
  getStatus,
  onProgress,
  signal,
  intervalMs = RENDER_POLL_INTERVAL_MS,
  maxWaitMs = RENDER_MAX_WAIT_MS,
  now = Date.now,
  sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
}) {
  const deadline = now() + maxWaitMs;
  if (signal?.aborted) throw abortError();

  let job = await start(renderId);

  while (true) {
    if (signal?.aborted) throw abortError();
    if (!job || typeof job !== 'object') throw new Error('The preparation status could not be read.');

    if (job.status === 'done') {
      const url = job.output?.url;
      if (!isHttps(url)) throw new Error('The prepared video could not be verified. Tap Retry.');
      return { url, size: Number.isFinite(job.output.size) ? job.output.size : null };
    }
    if (job.status === 'failed') throw new Error(job.error || 'Preparing the video failed. Tap Retry.');
    if (!ACTIVE.includes(job.status)) throw new Error('Unexpected preparation status. Tap Retry.');

    onProgress?.(Number.isFinite(job.progress) ? job.progress : null);

    if (now() >= deadline) throw new Error('Preparing the video took too long. Tap Retry.');
    await sleep(intervalMs);
    if (signal?.aborted) throw abortError();
    job = await getStatus(renderId);
  }
}
