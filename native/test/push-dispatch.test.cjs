const test = require('node:test');
const assert = require('node:assert/strict');
const { pushDispatchPayload, pushDispatchResult } = require('../lib/push-dispatch');

test('accepts a UUID message id', () => assert.deepEqual(pushDispatchPayload('123e4567-e89b-12d3-a456-426614174000'), { ok: true, value: { messageId: '123e4567-e89b-12d3-a456-426614174000' } }));
test('rejects missing message id', () => assert.equal(pushDispatchPayload('').ok, false));
test('rejects malformed message id', () => assert.equal(pushDispatchPayload('not-a-uuid').ok, false));
test('normalizes successful Expo dispatch counts', () => assert.deepEqual(pushDispatchResult({ sent: 2, attempted: 3 }), { sent: 2, attempted: 3 }));
test('does not trust negative counts', () => assert.deepEqual(pushDispatchResult({ sent: -1, attempted: '3' }), { sent: 0, attempted: 0 }));
