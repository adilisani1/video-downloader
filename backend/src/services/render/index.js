const { createRenderService } = require('./renderService');
const { createRenderStore } = require('./renderStore');
const { createRenderTokens } = require('./renderToken');
const config = require('../../config/env');

// Shared instances for the running server. With RENDER_TOKEN_SECRET, render ids survive restarts
// and work on any instance; without it they are memory-only UUIDs.
const tokens = config.renderTokenSecret ? createRenderTokens({ secret: config.renderTokenSecret }) : null;
const renderStore = createRenderStore({ tokens });
const renderService = createRenderService({ store: renderStore });

module.exports = { renderStore, renderService };
