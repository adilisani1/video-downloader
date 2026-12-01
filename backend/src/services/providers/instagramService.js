const { getRapidApiClient } = require('../../config/rapidApiClient');
const { assertProviderPayload, mapAxiosError } = require('./providerErrors');
const { normalizeVideoDetails } = require('./normalize');
const { renderStore } = require('../render');
const { logRenderRejection } = require('../render/diagnostics');

const ENDPOINT = '/instagram/v3/media/post/details';

async function getInstagramPostDetails(shortcode) {
  let data;
  try {
    const response = await getRapidApiClient().get(ENDPOINT, {
      params: {
        shortcode,
        renderableFormats: '720p', // Basic plan: one renderable format per request.
      },
    });
    data = response.data;
  } catch (err) {
    throw mapAxiosError(err);
  }
  assertProviderPayload(data);
  return normalizeVideoDetails(data, { platform: 'instagram', id: shortcode }, {
    registerRender: (config, meta) => renderStore.register(config, meta),
    onRenderRejected: logRenderRejection,
  });
}

module.exports = { getInstagramPostDetails };
