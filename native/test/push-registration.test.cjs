const test = require('node:test');
const assert = require('node:assert/strict');

(async () => {
  const { validateExpoPushToken, expoPushTokenRow } = await import('../lib/push-registration.js');
  test('accepts Expo push token formats', () => {
    assert.equal(validateExpoPushToken('ExponentPushToken[abc_123]').ok, true);
    assert.equal(validateExpoPushToken('ExpoPushToken[abc-123]').ok, true);
  });
  test('rejects malformed token strings', () => {
    assert.equal(validateExpoPushToken('https://example.com').ok, false);
    assert.equal(validateExpoPushToken('').ok, false);
  });
  test('creates owner-scoped iOS token row', () => {
    const row = expoPushTokenRow('user-1', 'ExponentPushToken[abc_123]', 'ios', 'iPhone');
    assert.deepEqual(row.value, { user_id:'user-1', expo_push_token:'ExponentPushToken[abc_123]', platform:'ios', device_name:'iPhone' });
  });
  test('rejects missing account and unsupported platform', () => {
    assert.equal(expoPushTokenRow('', 'ExponentPushToken[abc]', 'ios').ok, false);
    assert.equal(expoPushTokenRow('u', 'ExponentPushToken[abc]', 'web').ok, false);
  });
})();
