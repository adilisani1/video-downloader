const AppError = require('../../utils/AppError');

const PLAN_FORMAT_LIMIT = 'plan_format_limit';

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

/**
 * Converts an Axios error into an AppError without leaking request headers,
 * credentials or signed URLs. Nothing from the raw error is logged.
 */
function mapAxiosError(err) {
  if (err instanceof AppError) return err;

  if (err.code === 'ECONNABORTED' || err.code === 'ETIMEDOUT') {
    return new AppError('The video service took too long to respond.', 504, 'PROVIDER_TIMEOUT');
  }

  const status = err.response?.status;
  const data = err.response?.data;

  if (!status) {
    return new AppError('Could not reach the video service.', 502, 'PROVIDER_UNREACHABLE');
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
    return new AppError('Video service quota or rate limit reached. Please try again later.', 429, 'QUOTA_EXCEEDED');
  }
  if (status === 404) {
    return new AppError('Video not found or unavailable.', 404, 'VIDEO_NOT_FOUND');
  }
  if (status === 400 || status === 422) {
    return new AppError('The video service could not process this link.', 400, 'PROVIDER_BAD_REQUEST');
  }
  return new AppError('The video service returned an error.', 502, 'PROVIDER_ERROR');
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
  if (data.error) {
    const detail = describeProviderError(data.error);
    throw new AppError(
      detail ? `Video unavailable: ${detail}` : 'Video unavailable.',
      422,
      'VIDEO_UNAVAILABLE'
    );
  }
}

module.exports = { mapAxiosError, assertProviderPayload, hasPlanFormatLimit };
