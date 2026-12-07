const axios = require('axios');
const renderConfig = require('../../config/render');
const AppError = require('../../utils/AppError');
const { isSafeOutputUrl, stripUrls } = require('./renderUrls');
const { parseSseBuffer } = require('./sse');

/** Safe render diagnostics: render id prefix, statuses, progress, HTTP codes and hostnames only. */
const hostOf = (value) => {
  try {
    return new URL(value).hostname;
  } catch {
    return 'invalid-url';
  }
};
const log = (event, details) => {
  if (process.env.NODE_ENV === 'test') return;
  console.info(`[render:${event}]`, JSON.stringify(details));
};

const ACTIVE = ['pending', 'queued', 'downloading_inputs', 'processing', 'uploading_output'];
const TERMINAL = ['done', 'failed', 'not_found'];

/** Default HTTP layer: no RapidAPI headers (render URLs are self-authenticating), no redirects. */
const defaultHttp = {
  get: (url, { timeout }) =>
    axios.get(url, { timeout, maxRedirects: 0, validateStatus: () => true, responseType: 'json' }),
  async stream(url, { signal }) {
    const response = await axios.get(url, {
      responseType: 'stream',
      headers: { Accept: 'text/event-stream' },
      maxRedirects: 0,
      timeout: renderConfig.executionTimeoutMs,
      signal,
    });
    response.data.setEncoding?.('utf8');
    return response.data;
  },
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function createRenderService({
  store,
  http = defaultHttp,
  now = Date.now,
  maxWatchMs = renderConfig.maxWatchMs,
  maxReconnects = renderConfig.maxReconnects,
  reconnectDelayMs = renderConfig.reconnectDelayMs,
  executionTimeoutMs = renderConfig.executionTimeoutMs,
} = {}) {
  function getEntry(renderId) {
    const found = store.lookup(renderId);
    if (found.state === 'expired') {
      throw new AppError('The preparation link has expired. Fetch the video again.', 410, 'RENDER_EXPIRED');
    }
    if (found.state !== 'ok') {
      throw new AppError('This video preparation was not found. Fetch the video again.', 404, 'RENDER_NOT_FOUND');
    }
    return found.entry;
  }

  function setJob(entry, changes) {
    entry.job = { ...(entry.job || {}), ...changes, updatedAt: now() };
  }

  function fail(entry, message) {
    setJob(entry, { status: 'failed', error: message, output: null });
  }

  /** Applies one provider status event. Only a validated "done" event can set the output. */
  function applyEvent(entry, event) {
    if (!event || typeof event !== 'object') return;
    const { status } = event;
    const previous = entry.job?.status;
    if (status !== previous) {
      log('event', {
        renderId: entry.logId,
        status,
        progress: Number.isFinite(event.progress) ? event.progress : null,
        outputHost: status === 'done' && event.output ? hostOf(event.output.url) : undefined,
        outputSize: status === 'done' && event.output ? event.output.size ?? null : undefined,
        outputFields: status === 'done' && event.output && typeof event.output === 'object' ? Object.keys(event.output) : undefined,
        error: status === 'failed' || status === 'not_found' ? stripUrls(event.error) : undefined,
      });
    }

    if (status === 'done') {
      const output = event.output;
      if (!output || !isSafeOutputUrl(output.url)) {
        fail(entry, 'The prepared video could not be verified. Tap Retry.');
        return;
      }
      setJob(entry, {
        status: 'done',
        progress: 100,
        error: null,
        output: {
          url: output.url,
          size: Number.isFinite(output.size) && output.size > 0 ? output.size : null,
          expiresAt: typeof event.expires_at === 'string' ? event.expires_at : null,
        },
      });
      return;
    }
    if (status === 'failed') {
      fail(entry, event.error ? `Preparation failed: ${stripUrls(event.error)}` : 'Preparation failed.');
      return;
    }
    if (status === 'not_found') {
      fail(entry, 'The prepared video expired or was not found. Tap Retry.');
      return;
    }
    if (ACTIVE.includes(status)) {
      const progress = Number.isFinite(event.progress) ? Math.max(0, Math.min(100, Math.round(event.progress))) : null;
      setJob(entry, { status, progress: progress ?? entry.job?.progress ?? null, error: null });
    }
    // Unknown statuses are ignored.
  }

  /** Follows the SSE status stream with an overall deadline and a bounded number of reconnects. */
  async function watch(entry) {
    if (entry.watching) return;
    entry.watching = true;
    const deadline = now() + maxWatchMs;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), maxWatchMs);
    timer.unref?.();
    let reconnects = 0;

    try {
      while (true) {
        try {
          log('sse-connect', { renderId: entry.logId, attempt: reconnects + 1, host: hostOf(entry.config.sseStatusUrl) });
          const stream = await http.stream(entry.config.sseStatusUrl, { signal: controller.signal });
          let buffer = '';
          for await (const chunk of stream) {
            buffer += chunk;
            const parsed = parseSseBuffer(buffer);
            buffer = parsed.rest;
            for (const event of parsed.events) applyEvent(entry, event);
            if (TERMINAL.includes(entry.job?.status) || entry.job?.status === 'done') return;
            if (entry.job?.status === 'failed') return;
          }
        } catch (err) {
          // Only the error code / HTTP status is logged (URLs are signed).
          log('sse-error', { renderId: entry.logId, code: err?.code || null, httpStatus: err?.response?.status ?? null });
        }

        if (entry.job?.status === 'done' || entry.job?.status === 'failed') return;
        if (controller.signal.aborted || now() >= deadline) {
          fail(entry, 'Preparing the video took too long. Tap Retry.');
          return;
        }
        if (reconnects >= maxReconnects) {
          log('sse-gave-up', { renderId: entry.logId, lastStatus: entry.job?.status ?? null });
          fail(entry, 'Lost connection while preparing the video. Tap Retry.');
          return;
        }
        reconnects += 1;
        await sleep(reconnectDelayMs);
      }
    } finally {
      clearTimeout(timer);
      entry.watching = false;
    }
  }

  function view(entry) {
    const job = entry.job;
    let status = job?.status || 'not_started';
    let error = job?.error || null;
    let output = job?.status === 'done' ? job.output : null;

    if (output?.expiresAt && Date.parse(output.expiresAt) <= now()) {
      status = 'failed';
      error = 'The prepared video has expired. Tap Retry.';
      output = null;
    }
    return {
      renderId: entry.id,
      status,
      progress: job?.progress ?? null,
      error,
      output: output ? { url: output.url, size: output.size } : null,
    };
  }

  async function execute(entry) {
    let response;
    try {
      response = await http.get(entry.config.executionUrl, { timeout: executionTimeoutMs });
    } catch (err) {
      log('execute-error', { renderId: entry.logId, code: err?.code || null });
      if (err?.code === 'ECONNABORTED' || err?.code === 'ETIMEDOUT') {
        throw new AppError('The preparation server took too long to respond.', 504, 'RENDER_TIMEOUT');
      }
      throw new AppError('Could not reach the preparation server.', 502, 'RENDER_UNREACHABLE');
    }

    const { status } = response;
    log('execute', {
      renderId: entry.logId,
      httpStatus: status,
      bodyStatus: typeof response.data?.status === 'string' ? response.data.status : null,
      bodyFields: response.data && typeof response.data === 'object' ? Object.keys(response.data) : typeof response.data,
    });
    if (status === 200 || status === 202) {
      setJob(entry, { status: 'pending', progress: entry.job?.status === 'failed' ? 0 : entry.job?.progress ?? 0, error: null, output: null });
      watch(entry);
      return;
    }
    if (status === 410) {
      entry.configExpired = true;
      throw new AppError('The preparation link has expired. Fetch the video again.', 410, 'RENDER_EXPIRED');
    }
    if (status === 429) {
      throw new AppError(
        'Another quality of this video is still being prepared. Try again when it finishes.',
        429,
        'RENDER_BUSY'
      );
    }
    if (status === 400) {
      entry.configExpired = true;
      throw new AppError('The preparation link is no longer valid. Fetch the video again.', 410, 'RENDER_INVALID');
    }
    if (status >= 300 && status < 400) {
      throw new AppError('The preparation server returned an unexpected redirect.', 502, 'RENDER_PROVIDER_ERROR');
    }
    throw new AppError('The preparation server had a problem. Please try again later.', 502, 'RENDER_PROVIDER_ERROR');
  }

  return {
    applyEvent,
    /**
     * Starts (or re-attaches to) the render for an opaque id. Duplicate calls never start a second job:
     * an active or finished job is returned as-is, and concurrent calls share one execution request.
     */
    async start(renderId) {
      const entry = getEntry(renderId);
      if (entry.configExpired || now() > entry.expiresAt) {
        throw new AppError('The preparation link has expired. Fetch the video again.', 410, 'RENDER_EXPIRED');
      }

      const current = view(entry);
      const isActive = ACTIVE.includes(current.status);
      if (isActive || current.status === 'done') {
        if (isActive) watch(entry); // resume tracking if it had stopped
        return current;
      }

      if (!entry.starting) {
        entry.starting = execute(entry).finally(() => {
          entry.starting = null;
        });
      }
      await entry.starting;
      return view(entry);
    },

    /**
     * Never executes a render. If this instance rebuilt the entry from a token (restart or another
     * instance started the job), it re-attaches to the provider's status stream, which reports the
     * current state (a finished job replays its final "done" event; an unknown/expired job reports
     * not_found), and answers "pending" until the first event arrives.
     */
    status(renderId) {
      const entry = getEntry(renderId);
      if (entry.recovered && !entry.job) {
        log('recover', { renderId: entry.logId });
        setJob(entry, { status: 'pending', progress: null, error: null, output: null });
        watch(entry);
      }
      return view(entry);
    },
  };
}

module.exports = { createRenderService, ACTIVE, TERMINAL };
