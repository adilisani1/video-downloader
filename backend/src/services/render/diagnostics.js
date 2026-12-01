/**
 * Logs why a render config was rejected. The diagnostic contains only field names, protocols,
 * hostnames, ports, URL lengths and reason codes: never paths, query strings or tokens.
 */
function logRenderRejection(diagnostic) {
  const urls = Object.fromEntries(
    Object.entries(diagnostic.urls || {}).map(([name, info]) => [
      name,
      info.present ? `${info.protocol || 'unknown:'}//${info.host || 'unknown'} len=${info.length ?? 'n/a'}` : 'absent',
    ])
  );
  console.warn(
    '[render-config rejected]',
    JSON.stringify({
      platform: diagnostic.platform,
      quality: diagnostic.quality,
      problems: diagnostic.problems || [diagnostic.reason],
      fields: diagnostic.fields,
      urls,
    })
  );
}

module.exports = { logRenderRejection };
