const ALLOWED_FULFILLMENT = new Set(['shipping', 'pickup', 'both']);

function validateSellerProfile(input) {
  const display_name = String(input?.display_name ?? '').trim();
  const bio = String(input?.bio ?? '').trim();
  const specialty = String(input?.specialty ?? '').trim();
  const fulfillment_method = String(input?.fulfillment_method ?? 'shipping');
  const rawDays = String(input?.handling_days ?? '').trim();

  if (display_name.length < 2 || display_name.length > 40) {
    return { ok: false, error: 'Shop name must be 2–40 characters.' };
  }
  if (bio.length < 20 || bio.length > 500) return { ok: false, error: 'Shop description must be 20–500 characters.' };
  if (specialty.length < 2 || specialty.length > 80) return { ok: false, error: 'Specialty must be 2–80 characters.' };
  if (!ALLOWED_FULFILLMENT.has(fulfillment_method)) {
    return { ok: false, error: 'Choose shipping, pickup, or both.' };
  }
  if (!/^\d+$/.test(rawDays)) return { ok: false, error: 'Handling time must be a whole number from 1 to 14.' };
  const handling_days = Number(rawDays);
  if (!Number.isInteger(handling_days) || handling_days < 1 || handling_days > 14) {
    return { ok: false, error: 'Handling time must be between 1 and 14 days.' };
  }
  return { ok: true, value: { display_name, bio, specialty, fulfillment_method, handling_days } };
}

module.exports = { validateSellerProfile };
