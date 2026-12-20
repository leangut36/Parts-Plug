const test = require('node:test');
const assert = require('node:assert/strict');
const { publicBuildShareMessage } = require('../lib/public-build-share');

test('creates a shareable summary with title and vehicle', () => {
  assert.equal(publicBuildShareMessage({title:'Track X3',vehicle:'2018 BMW X3 M40i'}), 'PartsPlug community build\n\nTrack X3\n\n2018 BMW X3 M40i\n\nDiscover automotive builds and parts on PartsPlug.');
});

test('includes a bounded description when present', () => {
  const message = publicBuildShareMessage({title:'Street build',vehicle:'BMW M3',description:'Suspension, wheels and exhaust'});
  assert.match(message, /Suspension, wheels and exhaust/);
  assert.ok(message.length < 700);
});

test('rejects incomplete builds and safely ignores malformed descriptions', () => {
  assert.equal(publicBuildShareMessage(null), null);
  assert.equal(publicBuildShareMessage({title:'No vehicle'}), null);
  assert.equal(publicBuildShareMessage({title:'Build',vehicle:'BMW',description:42}), 'PartsPlug community build\n\nBuild\n\nBMW\n\nDiscover automotive builds and parts on PartsPlug.');
});
