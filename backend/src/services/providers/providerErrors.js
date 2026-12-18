const AppError = require('../../utils/AppError');

const PLAN_FORMAT_LIMIT = 'plan_format_limit';
const TEMPORARY_MESSAGE = 'The video service is having a temporary problem. Please try again in a moment.';

/** True when the provider payload mentions the plan format limit anywhere. */
function hasPlanFormatLimit(payload) {
  if (payload == null) return false;
  try {
    return JSON.stringify(payload).includes(PLAN_FORMAT_LIMIT);
  } catch {
    return false;
  }
}

/** Short, safe text from the provider's `error` field (never includes URLs or credentials). */
function describeProviderError(error) {
  if (typeof error === 'string') return error.slice(0, 200);
  if (error && typeof error === 'object') {
    const text = error.message || error.code || error.type;
    if (typeof text === 'string') return text.slice(0, 200);
  }
  return '';
}

/** Marks an error as safe to retry (a failure the provider documents as transient). */
function retryable(error) {
  error.retryable = true;
  return error;
}

/**
 * Converts an Axios error into an AppError without leaking request headers,
 * credentials or signed URLs. Nothing from the raw error is logged.
 */
function mapAxiosError(err) {
  if (err instanceof AppError) return err;

  if (err.code === 'ECONNABORTED' || err.code === 'ETIMEDOUT') {
    // Not retried: a second 30 s attempt would exceed the app's request timeout.
    return new AppError('The video service took too long to respond. Please try again.', 504, 'PROVIDER_TIMEOUT');
  }

  const status = err.response?.status;
  const data = err.response?.data;

  if (!status) {
    return retryable(new AppError('Could not reach the video service. Please try again.', 502, 'PROVIDER_UNREACHABLE'));
  }
  if (hasPlanFormatLimit(data)) {
    return new AppError(
      'The requested format is not available on the current subscription plan.',
      402,
      'PLAN_FORMAT_LIMIT'
    );
  }
  if (status === 401 || status === 403) {
    return new AppError('The video service rejected the request credentials.', 502, 'PROVIDER_AUTH_ERROR');
  }
  if (status === 429) {
    // Marketplace quota / rate limit: not retried, so a limit never multiplies paid calls.
    return new AppError('Video service quota or rate limit reached. Please try again later.', 429, 'QUOTA_EXCEEDED');
  }
  if (status === 404) {
    return new AppError('Video not found or unavailable.', 404, 'VIDEO_NOT_FOUND');
  }
  if (status === 400 || status === 422) {
    return new AppError('The video service could not process this link.', 400, 'PROVIDER_BAD_REQUEST');
  }
  if (status >= 500) {
    return retryable(new AppError(TEMPORARY_MESSAGE, 502, 'PROVIDER_ERROR'));
  }
  return new AppError('The video service returned an error.', 502, 'PROVIDER_ERROR');
}

// The platform refused the provider's own server (bot check). Not documented as recoverable:
// never retried and never worked around; it usually clears on the provider's side after a while.
const BOT_CHECK = /not a bot|confirm you(?:'|’)?re not|sign in to confirm|login_required/i;

// Documented transient error codes (https://docs.smvd.xyz/api/, "Error codes" and "Best practices").
const TRANSIENT_CODES = new Set([
  'non_2xx_response',
  'connection_error',
  'unexpected_redirect',
  'operation_timeout',
  'invalid_response_data',
]);

/**
 * Converts a provider `error` (HTTP 200 envelope) into a clean AppError. Raw provider text is
 * never shown to users. `retryable` is set only for failures the provider documents as transient.
 */
function classifyProviderError(error) {
  const code = typeof error?.code === 'string' ? error.code.toLowerCase() : '';
  const text = describeProviderError(error);

  if (BOT_CHECK.test(text)) {
    return new AppError(
      'The video platform is temporarily blocking our video service. Please try again later or try another video.',
      503,
      'PROVIDER_BLOCKED'
    );
  }
  if (TRANSIENT_CODES.has(code)) return retryable(new AppError(TEMPORARY_MESSAGE, 502, 'PROVIDER_TEMPORARY'));
  if (code === 'signin_required') {
    return new AppError('This video requires signing in, so it cannot be downloaded.', 422, 'VIDEO_SIGNIN_REQUIRED');
  }
  if (code === 'age_restricted') {
    return new AppError('This video is age-restricted, so it cannot be downloaded.', 422, 'VIDEO_AGE_RESTRICTED');
  }
  if (code === 'not_found') return new AppError('Video not found. Check the link and try again.', 404, 'VIDEO_NOT_FOUND');
  if (code.startsWith('invalid_') || code === 'params_not_found') {
    return new AppError('The video service could not process this link.', 400, 'PROVIDER_BAD_REQUEST');
  }
  if (code === 'unavailable' || /private|region|members|unavailable|unplayable|not found/i.test(text)) {
    return new AppError('This video is private, region-locked or otherwise unavailable.', 422, 'VIDEO_UNAVAILABLE');
  }
  return new AppError('This video could not be loaded. Please try again later or try another video.', 422, 'VIDEO_UNAVAILABLE');
}

/** Throws an AppError if a 2xx provider payload still reports an error. */
function assertProviderPayload(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new AppError('The video service returned an unexpected response.', 502, 'MALFORMED_PROVIDER_RESPONSE');
  }
  if (hasPlanFormatLimit(data.error)) {
    throw new AppError(
      'The requested format is not available on the current subscription plan.',
      402,
      'PLAN_FORMAT_LIMIT'
    );
  }
  if (data.error) throw classifyProviderError(data.error);
}

module.exports = { mapAxiosError, assertProviderPayload, classifyProviderError, hasPlanFormatLimit };
