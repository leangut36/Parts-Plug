'use strict';

function publicBuildShareMessage(build) {
  if (!build || typeof build !== 'object') return null;
  const title = typeof build.title === 'string' ? build.title.trim() : '';
  const vehicle = typeof build.vehicle === 'string' ? build.vehicle.trim() : '';
  if (!title || !vehicle) return null;
  const description = typeof build.description === 'string' ? build.description.trim() : '';
  const lines = ['PartsPlug community build', title, vehicle];
  if (description) lines.push(description.slice(0, 500));
  if (typeof build.id === 'string') {
    const { publicBuildDeepLink } = require('./public-build-deep-link');
    const link = publicBuildDeepLink(build.id);
    if (link) lines.push(link);
  }
  lines.push('Discover automotive builds and parts on PartsPlug.');
  return lines.join('\n\n');
}

module.exports = { publicBuildShareMessage };
