'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { validateDisputeEvidence, MAX_EVIDENCE_BYTES } = require('../lib/dispute-evidence');

const order = '123e4567-e89b-42d3-a456-426614174000';
const user = '123e4567-e89b-42d3-b456-426614174001';
const file = (overrides = {}) => ({ name: 'damage-photo.jpg', mimeType: 'image/jpeg', sizeBytes: 1024, ...overrides });

test('builds owner- and order-scoped private object paths', () => {
  const result = validateDisputeEvidence([file()], order, user);
  assert.equal(result.ok, true);
  assert.deepEqual(result.value[0], {
    objectPath: order + '/' + user + '/damage-photo.jpg',
    mimeType: 'image/jpeg',
    sizeBytes: 1024
  });
});

test('accepts only supported image and PDF evidence types', () => {
  for (const mimeType of ['image/jpeg', 'image/png', 'image/webp', 'application/pdf']) {
    assert.equal(validateDisputeEvidence([file({ mimeType })], order, user).ok, true);
  }
  assert.equal(validateDisputeEvidence([file({ mimeType: 'text/html' })], order, user).ok, false);
});

test('enforces one-to-five files and a ten-megabyte per-file limit', () => {
  assert.equal(validateDisputeEvidence([], order, user).ok, false);
  assert.equal(validateDisputeEvidence(Array.from({ length: 6 }, (_, i) => file({ name: 'f' + i + '.jpg' })), order, user).ok, false);
  assert.equal(validateDisputeEvidence([file({ sizeBytes: MAX_EVIDENCE_BYTES + 1 })], order, user).ok, false);
  assert.equal(validateDisputeEvidence([file({ sizeBytes: MAX_EVIDENCE_BYTES })], order, user).ok, true);
});

test('rejects path traversal, duplicate names and invalid identities', () => {
  assert.equal(validateDisputeEvidence([file({ name: '../private.jpg' })], order, user).ok, false);
  assert.equal(validateDisputeEvidence([file(), file()], order, user).ok, false);
  assert.equal(validateDisputeEvidence([file()], 'not-an-order', user).ok, false);
});
