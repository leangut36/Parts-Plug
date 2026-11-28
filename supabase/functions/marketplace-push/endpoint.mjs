const providers = [
  'fcm.googleapis.com',
  'updates.push.services.mozilla.com',
  'wns2-by3p.notify.windows.com',
  'web.push.apple.com',
];

export function pushEndpoint(value) {
  if (typeof value !== 'string' || value.length > 2048) return null;
  try {
    const url = new URL(value);
    const trusted = providers.includes(url.hostname) || url.hostname.endsWith('.push.apple.com');
    if (url.protocol !== 'https:' || url.port || url.username || url.password || url.hash || !trusted) return null;
    return url.href;
  } catch {
    return null;
  }
}
