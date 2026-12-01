const rateLimit = require('express-rate-limit');
const config = require('../config/env');

const limitHandler = (req, res) => {
  res.status(429).json({
    success: false,
    error: { code: 'RATE_LIMITED', message: 'Too many requests. Please try again later.' },
  });
};

/** Render status polling is excluded here and limited separately below. */
const isRenderStatus = (req) => req.method === 'GET' && /^\/render\/[^/]+\/status$/.test(req.path);

const apiLimiter = rateLimit({
  windowMs: config.rateLimit.windowMs,
  limit: config.rateLimit.max,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: isRenderStatus,
  handler: limitHandler,
});

// The app polls about every 2 seconds while preparing: 400 per 15 minutes leaves headroom.
const renderStatusLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 400,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: limitHandler,
});

// Video details cost RapidAPI credits: a stricter per-IP limit applies only to POST /api/video/info,
// so render status polling is never affected by it.
const videoInfoLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: config.videoInfoRateLimitMax,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: (req, res) =>
    res.status(429).json({
      success: false,
      error: { code: 'RATE_LIMITED', message: 'Too many video lookups. Please wait a few minutes and try again.' },
    }),
});

module.exports = { apiLimiter, renderStatusLimiter, videoInfoLimiter };
