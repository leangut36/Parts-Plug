'use strict';

const BUILD_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const BUILD_LINK_PREFIX = 'partsplug://build/';

function publicBuildDeepLink(buildId) {
  if (typeof buildId !== 'string' || !BUILD_ID.test(buildId.trim())) return null;
  return BUILD_LINK_PREFIX + buildId.trim();
}

function parsePublicBuildDeepLink(value) {
  if (typeof value !== 'string' || value.length > 2048) return null;
  let parsed;
  try { parsed = new URL(value); } catch { return null; }
  if (parsed.protocol !== 'partsplug:' || parsed.hostname !== 'build' ||
      parsed.username || parsed.password || parsed.port || parsed.search || parsed.hash) return null;
  const id = parsed.pathname.replace(/^\//, '');
  return BUILD_ID.test(id) ? id : null;
}

module.exports = { publicBuildDeepLink, parsePublicBuildDeepLink };
