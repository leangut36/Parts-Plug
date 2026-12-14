const ALLOWED_FULFILLMENT = new Set(['shipping', 'local_pickup', 'both']);

function validateSellerProfile(input) {
  const display_name = String(input?.display_name ?? '').trim();
  const bio = String(input?.bio ?? '').trim();
  const specialty = String(input?.specialty ?? '').trim();
  const fulfillment_method = String(input?.fulfillment_method ?? 'shipping');
  const rawDays = String(input?.handling_days ?? '').trim();

  if (display_name.length < 2 || display_name.length > 60) {
    return { ok: false, error: 'Shop name must be 2–60 characters.' };
  }
  if (bio.length > 500) return { ok: false, error: 'Shop description must be 500 characters or fewer.' };
  if (specialty.length > 100) return { ok: false, error: 'Specialty must be 100 characters or fewer.' };
  if (!ALLOWED_FULFILLMENT.has(fulfillment_method)) {
    return { ok: false, error: 'Choose shipping, local pickup, or both.' };
  }
  if (!/^\\d+$/.test(rawDays)) return { ok: false, error: 'Handling time must be a whole number from 0 to 30.' };
  const handling_days = Number(rawDays);
  if (!Number.isInteger(handling_days) || handling_days < 0 || handling_days > 30) {
    return { ok: false, error: 'Handling time must be between 0 and 30 days.' };
  }
  return { ok: true, value: { display_name, bio, specialty, fulfillment_method, handling_days } };
}

module.exports = { validateSellerProfile };
