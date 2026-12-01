const config = require('./env');

/**
 * Native mobile requests have no Origin header and are allowed.
 * Browser requests are allowed only from origins listed in CORS_ORIGINS.
 */
const corsOptions = {
  origin(origin, callback) {
    if (!origin || config.corsOrigins.includes(origin)) {
      return callback(null, true);
    }
    return callback(null, false);
  },
  methods: ['GET', 'POST'],
  allowedHeaders: ['Content-Type'],
  maxAge: 600,
};

module.exports = corsOptions;
