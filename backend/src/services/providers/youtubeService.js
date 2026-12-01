const { getRapidApiClient } = require('../../config/rapidApiClient');
const { assertProviderPayload, mapAxiosError } = require('./providerErrors');
const { normalizeVideoDetails } = require('./normalize');
const { renderStore } = require('../render');
const { logRenderRejection } = require('../render/diagnostics');

const ENDPOINT = '/youtube/v3/video/details';

async function getYouTubeVideoDetails(videoId) {
  let data;
  try {
    const response = await getRapidApiClient().get(ENDPOINT, {
      params: {
        videoId,
        urlAccess: 'normal',
        renderableFormats: '720p', // Basic plan: one renderable format per request.
        getTranscript: 'false',
      },
    });
    data = response.data;
  } catch (err) {
    throw mapAxiosError(err);
  }
  assertProviderPayload(data);
  return normalizeVideoDetails(data, { platform: 'youtube', id: videoId }, {
    registerRender: (config, meta) => renderStore.register(config, meta),
    onRenderRejected: logRenderRejection,
  });
}

module.exports = { getYouTubeVideoDetails };
