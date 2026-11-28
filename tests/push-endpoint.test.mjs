import assert from 'node:assert/strict';
import test from 'node:test';
import { pushEndpoint } from '../supabase/functions/marketplace-push/endpoint.mjs';

test('accepts supported HTTPS push endpoints', () => {
  for (const host of ['fcm.googleapis.com', 'updates.push.services.mozilla.com', 'web.push.apple.com']) {
    const url = 'https://' + host + '/push/token';
    assert.equal(pushEndpoint(url), url);
  }
});

test('rejects unrelated origins, credentials, ports and fragments', () => {
  for (const url of [
    'https://example.com/token', 'http://fcm.googleapis.com/token',
    'https://fcm.googleapis.com.example.com/token', 'https://fcm.googleapis.com:65535/token',
    'https://name:password@fcm.googleapis.com/token', 'https://fcm.googleapis.com/token#fragment',
  ]) assert.equal(pushEndpoint(url), null);
});
