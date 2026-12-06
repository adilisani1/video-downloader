const { getRapidApiClient } = require('../../config/rapidApiClient');
const { assertProviderPayload, mapAxiosError } = require('./providerErrors');
const { normalizeVideoDetails } = require('./normalize');
const { renderStore } = require('../render');
const { logRenderRejection } = require('../render/diagnostics');

const ENDPOINT = '/facebook/v3/post/details';

/** Stable id for history and duplicate checks: the provider's numeric id, else one derived from the link. */
function facebookIdOf(data, canonicalUrl) {
  const raw = data?.metadata?.additionalData?.id;
  const id = typeof raw === 'number' ? String(raw) : typeof raw === 'string' ? raw.trim() : '';
  if (/^[\w-]{1,64}$/.test(id)) return id;
  const fromUrl = canonicalUrl.match(/(?:v=|\/)([\w-]+)\/?$/);
  return fromUrl ? fromUrl[1].slice(0, 64) : 'facebook';
}

/** Fetches a public Facebook video or Reel. `canonicalUrl` comes from canonicalFacebookUrl(). */
async function getFacebookVideoDetails(canonicalUrl) {
  let data;
  try {
    const response = await getRapidApiClient().get(ENDPOINT, {
      params: {
        url: canonicalUrl,
        renderableFormats: '720p', // Basic plan: one renderable format per request.
      },
    });
    data = response.data;
  } catch (err) {
    throw mapAxiosError(err);
  }
  assertProviderPayload(data);
  return normalizeVideoDetails(data, { platform: 'facebook', id: facebookIdOf(data, canonicalUrl) }, {
    registerRender: (config, meta) => renderStore.register(config, meta),
    onRenderRejected: logRenderRejection,
  });
}

module.exports = { getFacebookVideoDetails, facebookIdOf };
