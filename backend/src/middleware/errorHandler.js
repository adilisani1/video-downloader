const config = require('../config/env');

/** Name, code and message only, with URLs removed. */
const safeErrorSummary = (err) => ({
  name: err?.name,
  code: err?.code,
  status: err?.response?.status,
  message: String(err?.message || '').replace(/(https?|wss?):\/\/\S+/gi, '[link]').slice(0, 300),
});

// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  // Malformed JSON body from express.json()
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({
      success: false,
      error: { code: 'INVALID_JSON', message: 'Request body contains invalid JSON.' },
    });
  }
  if (err.type === 'entity.too.large') {
    return res.status(413).json({
      success: false,
      error: { code: 'PAYLOAD_TOO_LARGE', message: 'Request body is too large.' },
    });
  }

  const statusCode = err.isOperational ? err.statusCode : 500;
  const code = err.isOperational ? err.code : 'INTERNAL_ERROR';
  const message = err.isOperational ? err.message : 'Something went wrong. Please try again later.';

  if (!err.isOperational) {
    // Never log the raw error: provider (axios) errors carry request headers, including the API key.
    console.error('Unhandled error:', safeErrorSummary(err));
  }

  const body = { success: false, error: { code, message } };
  if (err.details) body.error.details = err.details;
  if (!config.isProduction && !err.isOperational) body.error.stack = err.stack;

  return res.status(statusCode).json(body);
};

module.exports = errorHandler;
module.exports.safeErrorSummary = safeErrorSummary;
