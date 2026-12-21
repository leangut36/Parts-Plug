'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createDisputeEvidenceLink, BUCKET, SIGNED_URL_SECONDS } = require('../lib/dispute-evidence-link');

const order = { id: '123e4567-e89b-42d3-a456-426614174000', buyerId: '123e4567-e89b-42d3-b456-426614174001', sellerId: '123e4567-e89b-42d3-b456-426614174002', testMode: true };
const file = { id: 'file-1', order_id: '123e4567-e89b-42d3-a456-426614174000', uploader_id: '123e4567-e89b-42d3-b456-426614174001', object_path: '123e4567-e89b-42d3-a456-426614174000/123e4567-e89b-42d3-b456-426614174001/photo.jpg' };

function client(response = { data: { signedUrl: 'https://storage.example/signed' }, error: null }) {
  const calls = [];
  return { calls, storage: { from(bucket) { calls.push(['bucket', bucket]); return { async createSignedUrl(path, ttl) { calls.push(['sign', path, ttl]); return response; } }; } } };
}

test('creates a short-lived signed link for an order participant', async () => {
  const supabase = client();
  const result = await createDisputeEvidenceLink(supabase, file, order, '123e4567-e89b-42d3-b456-426614174001');
  assert.equal(result.ok, true);
  assert.equal(result.value.url, 'https://storage.example/signed');
  assert.deepEqual(supabase.calls, [['bucket', BUCKET], ['sign', file.object_path, SIGNED_URL_SECONDS]]);
});

test('allows the other order participant but rejects unrelated users', async () => {
  const supabase = client();
  assert.equal((await createDisputeEvidenceLink(supabase, file, order, '123e4567-e89b-42d3-b456-426614174002')).ok, true);
  assert.equal((await createDisputeEvidenceLink(supabase, file, order, 'stranger')).ok, false);
});

test('rejects cross-order, non-test and mismatched storage paths before signing', async () => {
  const supabase = client();
  assert.equal((await createDisputeEvidenceLink(supabase, { ...file, order_id: 'other' }, order, '123e4567-e89b-42d3-b456-426614174001')).ok, false);
  assert.equal((await createDisputeEvidenceLink(supabase, file, { ...order, testMode: false }, '123e4567-e89b-42d3-b456-426614174001')).ok, false);
  assert.equal((await createDisputeEvidenceLink(supabase, { ...file, object_path: '123e4567-e89b-42d3-a456-426614174000/someone-else/photo.jpg' }, order, '123e4567-e89b-42d3-b456-426614174001')).ok, false);
  assert.equal(supabase.calls.length, 0);
});

test('returns storage failures without leaking a link', async () => {
  const supabase = client({ data: null, error: { message: 'Storage denied' } });
  const result = await createDisputeEvidenceLink(supabase, file, order, '123e4567-e89b-42d3-b456-426614174001');
  assert.equal(result.ok, false);
  assert.match(result.error, /Storage denied/);
});

test('rejects path traversal, extra path segments and non-participant uploaders before signing', async () => {
  const supabase = client();
  for (const object_path of [
    '123e4567-e89b-42d3-a456-426614174000/123e4567-e89b-42d3-b456-426614174001/../123e4567-e89b-42d3-b456-426614174002/secret.pdf',
    '123e4567-e89b-42d3-a456-426614174000/123e4567-e89b-42d3-b456-426614174001/nested/photo.jpg',
    '123e4567-e89b-42d3-a456-426614174000/123e4567-e89b-42d3-b456-426614174001/../../other',
    '123e4567-e89b-42d3-a456-426614174000/stranger/photo.jpg'
  ]) {
    const result = await createDisputeEvidenceLink(supabase, { ...file, object_path,
      uploader_id: object_path.includes('/stranger/') ? 'stranger' : '123e4567-e89b-42d3-b456-426614174001' }, order, '123e4567-e89b-42d3-b456-426614174001');
    assert.equal(result.ok, false, object_path);
  }
  assert.equal(supabase.calls.length, 0);
});

test('accepts only a simple filename in the exact order/uploader storage layout', async () => {
  const supabase = client();
  const result = await createDisputeEvidenceLink(supabase, file, order, '123e4567-e89b-42d3-b456-426614174001');
  assert.equal(result.ok, true);
});
