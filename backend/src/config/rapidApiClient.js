const axios = require('axios');
const config = require('./env');
const AppError = require('../utils/AppError');
const creditBudget = require('../services/creditBudgetInstance');

const REQUEST_TIMEOUT_MS = 30000;

let client = null;

/**
 * Lazily creates the shared RapidAPI Axios client.
 * No automatic retries: each call counts against the monthly quota.
 */
function getRapidApiClient() {
  if (!config.rapidApi.isConfigured) {
    throw new AppError('Video service is not configured.', 503, 'PROVIDER_NOT_CONFIGURED');
  }
  if (!client) {
    client = axios.create({
      baseURL: `https://${config.rapidApi.host}`,
      timeout: REQUEST_TIMEOUT_MS,
      headers: {
        'x-rapidapi-key': config.rapidApi.key,
        'x-rapidapi-host': config.rapidApi.host,
      },
    });
    // Track the plan's remaining quota from every response (success or error). Headers only; nothing logged.
    client.interceptors.response.use(
      (response) => {
        creditBudget.recordProviderHeaders(response.headers);
        return response;
      },
      (error) => {
        creditBudget.recordProviderHeaders(error?.response?.headers);
        return Promise.reject(error);
      }
    );
  }
  return client;
}

module.exports = { getRapidApiClient };
