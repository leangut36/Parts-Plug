const test = require('node:test');
const assert = require('node:assert/strict');
const { summarizeExpoPushTickets } = require('../lib/push-ticket-results');

test('counts successful Expo tickets and preserves attempted count', () => {
  assert.deepEqual(summarizeExpoPushTickets(['a','b'], [{status:'ok'}, {status:'ok'}]), { sent:2, attempted:2, invalidTokens:[] });
});
test('identifies only DeviceNotRegistered tokens for cleanup', () => {
  assert.deepEqual(summarizeExpoPushTickets(['good','stale','other'], [
    {status:'ok'}, {status:'error',details:{error:'DeviceNotRegistered'}}, {status:'error',details:{error:'MessageRateExceeded'}}
  ]), { sent:1, attempted:3, invalidTokens:['stale'] });
});
test('does not treat unrelated errors as invalid devices', () => {
  const result = summarizeExpoPushTickets(['a'], [{status:'error',details:{error:'InvalidCredentials'}}]);
  assert.deepEqual(result, {sent:0,attempted:1,invalidTokens:[]});
});
test('handles malformed and missing ticket arrays safely', () => {
  assert.deepEqual(summarizeExpoPushTickets(null, null), {sent:0,attempted:0,invalidTokens:[]});
});
test('does not pair tickets beyond the available token list', () => {
  assert.deepEqual(summarizeExpoPushTickets(['a'], [{status:'ok'}, {status:'error',details:{error:'DeviceNotRegistered'}}]), {sent:1,attempted:1,invalidTokens:[]});
});
