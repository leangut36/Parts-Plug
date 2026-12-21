const ALLOWED_FULFILLMENT = new Set(['shipping', 'pickup', 'both']);

function normalizeProfileText(value, { multiline = false } = {}) {
  let text = String(value ?? '').normalize('NFC').replace(/\r\n?/g, '\n');
  const forbidden = multiline ? /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/ : /[\u0000-\u001F\u007F]/;
  if (forbidden.test(text)) return null;
  if (multiline) return text.split('\n').map(line => line.replace(/[\t ]+/g, ' ').trim()).join('\n').trim();
  return text.replace(/\s+/g, ' ').trim();
}

function validateSellerProfile(input) {
  const display_name = normalizeProfileText(input?.display_name);
  const bio = normalizeProfileText(input?.bio, { multiline: true });
  const specialty = normalizeProfileText(input?.specialty);
  const fulfillment_method = String(input?.fulfillment_method ?? 'shipping');
  const rawDays = String(input?.handling_days ?? '').trim();
  if (display_name === null || display_name.length < 2 || display_name.length > 40) return { ok: false, error: 'Shop name must be 2–40 characters and contain no control characters.' };
  if (bio === null || bio.length < 20 || bio.length > 500) return { ok: false, error: 'Shop description must be 20–500 characters and contain no unsupported control characters.' };
  if (specialty === null || specialty.length < 2 || specialty.length > 80) return { ok: false, error: 'Specialty must be 2–80 characters and contain no control characters.' };
  if (!ALLOWED_FULFILLMENT.has(fulfillment_method)) return { ok: false, error: 'Choose shipping, pickup, or both.' };
  if (!/^\d+$/.test(rawDays)) return { ok: false, error: 'Handling time must be a whole number from 1 to 14.' };
  const handling_days = Number(rawDays);
  if (!Number.isInteger(handling_days) || handling_days < 1 || handling_days > 14) return { ok: false, error: 'Handling time must be between 1 and 14 days.' };
  return { ok: true, value: { display_name, bio, specialty, fulfillment_method, handling_days } };
}

function sellerOnboardingProgress(input = {}) {
  const name = normalizeProfileText(input.display_name);
  const bio = normalizeProfileText(input.bio, { multiline: true });
  const specialty = normalizeProfileText(input.specialty);
  const method = String(input.fulfillment_method ?? '');
  const days = String(input.handling_days ?? '').trim();
  const steps = [
    { key: 'shop_name', label: 'Shop name', complete: name !== null && name.length >= 2 && name.length <= 40 },
    { key: 'shop_description', label: 'Shop description', complete: bio !== null && bio.length >= 20 && bio.length <= 500 },
    { key: 'specialty', label: 'Parts specialty', complete: specialty !== null && specialty.length >= 2 && specialty.length <= 80 },
    { key: 'fulfillment', label: 'Fulfillment method', complete: ALLOWED_FULFILLMENT.has(method) },
    { key: 'handling_time', label: 'Handling time', complete: /^\\d+$/.test(days) && Number(days) >= 1 && Number(days) <= 14 }
  ];
  const completed = steps.filter(step => step.complete).length;
  return { steps, completed, total: steps.length, percent: Math.round(completed / steps.length * 100), ready: completed === steps.length };
}

module.exports = { normalizeProfileText, validateSellerProfile, sellerOnboardingProgress };
