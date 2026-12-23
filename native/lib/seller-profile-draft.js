const DRAFT_PREFIX = 'partsplug:seller-profile-draft:';
const MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;
const FIELDS = ['display_name', 'bio', 'specialty', 'fulfillment_method', 'handling_days'];

function draftKey(userId) {
  const id = String(userId ?? '').trim();
  return id && id.length <= 200 && !/[\u0000-\u001f\u007f]/.test(id) ? DRAFT_PREFIX + id : null;
}

function sanitizeSellerProfileDraft(input = {}) {
  const value = {};
  for (const field of FIELDS) {
    const raw = input?.[field];
    value[field] = String(raw ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').slice(0, field === 'bio' ? 500 : field === 'specialty' ? 80 : field === 'display_name' ? 40 : 14);
  }
  if (!['shipping', 'pickup', 'both'].includes(value.fulfillment_method)) value.fulfillment_method = 'shipping';
  if (!/^\d{0,2}$/.test(value.handling_days)) value.handling_days = '3';
  return value;
}

async function saveSellerProfileDraft(storage, userId, profile, now = Date.now()) {
  const key = draftKey(userId);
  if (!key || !storage?.setItem) return { ok: false, error: 'A valid seller account and local storage are required.' };
  const record = { user_id: String(userId), saved_at: now, profile: sanitizeSellerProfileDraft(profile) };
  try {
    await storage.setItem(key, JSON.stringify(record));
    return { ok: true, value: record };
  } catch (error) {
    return { ok: false, error: error?.message || 'Draft could not be saved on this device.' };
  }
}

async function loadSellerProfileDraft(storage, userId, now = Date.now()) {
  const key = draftKey(userId);
  if (!key || !storage?.getItem) return { ok: false, value: null, reason: 'unavailable' };
  try {
    const raw = await storage.getItem(key);
    if (!raw) return { ok: true, value: null, reason: 'missing' };
    const record = JSON.parse(raw);
    const age = now - Number(record?.saved_at);
    if (record?.user_id !== String(userId) || !Number.isFinite(age) || age < -5 * 60 * 1000 || age > MAX_AGE_MS || !record?.profile || typeof record.profile !== 'object') {
      await storage.removeItem?.(key);
      return { ok: true, value: null, reason: 'expired_or_invalid' };
    }
    return { ok: true, value: { ...record, profile: sanitizeSellerProfileDraft(record.profile) }, reason: 'restored' };
  } catch {
    try { await storage.removeItem?.(key); } catch {}
    return { ok: false, value: null, reason: 'invalid' };
  }
}

async function clearSellerProfileDraft(storage, userId) {
  const key = draftKey(userId);
  if (!key || !storage?.removeItem) return { ok: false };
  try { await storage.removeItem(key); return { ok: true }; }
  catch { return { ok: false }; }
}

module.exports = { saveSellerProfileDraft, loadSellerProfileDraft, clearSellerProfileDraft, sanitizeSellerProfileDraft, DRAFT_PREFIX, MAX_AGE_MS };
