const TOKEN_PATTERN = /^(ExponentPushToken|ExpoPushToken)\\[[A-Za-z0-9_\\-]+\\]$/;
export function validateExpoPushToken(token) {
  if (typeof token !== 'string' || !TOKEN_PATTERN.test(token.trim())) {
    return { ok: false, error: 'Expo returned an invalid push token.' };
  }
  return { ok: true, token: token.trim() };
}
export function expoPushTokenRow(userId, token, platform, deviceName = '') {
  const checked = validateExpoPushToken(token);
  if (!checked.ok) return checked;
  if (typeof userId !== 'string' || !userId.trim()) return { ok: false, error: 'Sign in before enabling notifications.' };
  if (!['ios', 'android'].includes(platform)) return { ok: false, error: 'Push notifications require an iOS or Android device.' };
  return { ok: true, value: {
    user_id: userId,
    expo_push_token: checked.token,
    platform,
    device_name: typeof deviceName === 'string' ? deviceName.slice(0, 120) : ''
  }};
}
