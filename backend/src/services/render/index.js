const { createRenderService } = require('./renderService');
const { createRenderStore } = require('./renderStore');

// Shared instances for the running server.
const renderStore = createRenderStore();
const renderService = createRenderService({ store: renderStore });

module.exports = { renderStore, renderService };
