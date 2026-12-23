const test = require('node:test');
const assert = require('node:assert/strict');
const { saveSellerProfileDraft, loadSellerProfileDraft, clearSellerProfileDraft, DRAFT_PREFIX, MAX_AGE_MS } = require('../lib/seller-profile-draft');

function storage() {
  const values = new Map();
  return {
    values,
    async setItem(key, value) { values.set(key, value); },
    async getItem(key) { return values.get(key) ?? null; },
    async removeItem(key) { values.delete(key); }
  };
}
const profile = { display_name: 'NoVA Parts', bio: 'OEM and performance parts for local enthusiasts.', specialty: 'BMW', fulfillment_method: 'both', handling_days: '3', ignored: 'private' };

test('saves a seller draft under an account-scoped local key', async () => {
  const store = storage();
  const result = await saveSellerProfileDraft(store, 'seller-a', profile, 1000);
  assert.equal(result.ok, true);
  assert.equal(store.values.has(DRAFT_PREFIX + 'seller-a'), true);
  assert.equal(JSON.parse(store.values.get(DRAFT_PREFIX + 'seller-a')).profile.ignored, undefined);
});

test('restores the same seller draft and sanitizes unsupported values', async () => {
  const store = storage();
  await saveSellerProfileDraft(store, 'seller-a', { ...profile, fulfillment_method: 'drone', handling_days: '99' }, 1000);
  const result = await loadSellerProfileDraft(store, 'seller-a', 2000);
  assert.equal(result.reason, 'restored');
  assert.equal(result.value.profile.fulfillment_method, 'shipping');
  assert.equal(result.value.profile.handling_days, '3');
});

test('never restores another account draft', async () => {
  const store = storage();
  await saveSellerProfileDraft(store, 'seller-a', profile, 1000);
  const result = await loadSellerProfileDraft(store, 'seller-b', 2000);
  assert.equal(result.value, null);
  assert.equal(result.reason, 'missing');
});

test('removes expired and future-dated drafts', async () => {
  const store = storage();
  await saveSellerProfileDraft(store, 'seller-a', profile, 1000);
  assert.equal((await loadSellerProfileDraft(store, 'seller-a', 1000 + MAX_AGE_MS + 1)).reason, 'expired_or_invalid');
  await saveSellerProfileDraft(store, 'seller-a', profile, 1000 + 10 * 60 * 1000);
  assert.equal((await loadSellerProfileDraft(store, 'seller-a', 1000)).reason, 'expired_or_invalid');
});

test('clears a draft after successful server save', async () => {
  const store = storage();
  await saveSellerProfileDraft(store, 'seller-a', profile, 1000);
  assert.equal((await clearSellerProfileDraft(store, 'seller-a')).ok, true);
  assert.equal((await loadSellerProfileDraft(store, 'seller-a', 2000)).value, null);
});

test('handles corrupt JSON and storage failures without throwing', async () => {
  const store = storage();
  store.values.set(DRAFT_PREFIX + 'seller-a', '{bad json');
  assert.equal((await loadSellerProfileDraft(store, 'seller-a')).reason, 'invalid');
  const broken = { async setItem() { throw new Error('disk full'); } };
  assert.equal((await saveSellerProfileDraft(broken, 'seller-a', profile)).ok, false);
  assert.equal((await clearSellerProfileDraft({}, 'seller-a')).ok, false);
});
