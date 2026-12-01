const config = require('../config/env');
const { createCreditBudget } = require('./creditBudget');

// One budget for the whole server process.
module.exports = createCreditBudget(config.credits);
