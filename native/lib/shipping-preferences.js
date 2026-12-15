const CARRIERS = ['UPS','USPS','FedEx','DHL','Other'];
function normalizeShippingPreferences(row) {
  const carrier = CARRIERS.includes(row?.carrier) ? row.carrier : 'USPS';
  const days = Number(row?.handling_days);
  return {
    carrier,
    handlingDays: Number.isInteger(days) && days >= 1 && days <= 14 ? days : 3,
    domesticShipping: row?.domestic_shipping !== false,
    localPickup: row?.local_pickup === true,
    freight: row?.freight === true
  };
}
function validateShippingPreferences(value) {
  const carrier = String(value?.carrier || '');
  const handlingDays = Number(value?.handlingDays);
  if (!CARRIERS.includes(carrier)) return { ok:false, error:'Choose a supported carrier.' };
  if (!Number.isInteger(handlingDays) || handlingDays < 1 || handlingDays > 14) return { ok:false, error:'Handling time must be between 1 and 14 days.' };
  if (value.domesticShipping !== true && value.localPickup !== true && value.freight !== true) return { ok:false, error:'Select at least one fulfillment option.' };
  return { ok:true, value:{carrier,handling_days:handlingDays,domestic_shipping:value.domesticShipping===true,local_pickup:value.localPickup===true,freight:value.freight===true} };
}
module.exports = { CARRIERS, normalizeShippingPreferences, validateShippingPreferences };
