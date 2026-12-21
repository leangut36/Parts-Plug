const CURRENT_YEAR = new Date().getFullYear();
function validateVehicle(input) {
  const year = Number(input?.year);
  const make = String(input?.make || '').trim();
  const model = String(input?.model || '').trim();
  const trim = String(input?.trim || '').trim();
  const engine = String(input?.engine || '').trim();
  if (!Number.isInteger(year) || year < 1900 || year > CURRENT_YEAR + 2) return { ok:false, error:'Enter a valid model year.' };
  if (!make || make.length > 60) return { ok:false, error:'Enter a make (up to 60 characters).' };
  if (!model || model.length > 80) return { ok:false, error:'Enter a model (up to 80 characters).' };
  if (trim.length > 80 || engine.length > 80) return { ok:false, error:'Trim and engine must be 80 characters or fewer.' };
  return { ok:true, value:{year,make,model,trim,engine} };
}
function normalizeVehicle(row) {
  if (!row || typeof row.id !== 'string' || !Number.isInteger(Number(row.year)) || !row.make || !row.model) return null;
  return {id:row.id,year:Number(row.year),make:String(row.make).trim(),model:String(row.model).trim(),trim:String(row.trim||''),engine:String(row.engine||'')};
}
function vehicleLabel(v) { return [v.year,v.make,v.model,v.trim].filter(Boolean).join(' '); }
function normalizeFitmentText(value) {
  return String(value || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase()
    .replace(/[^a-z0-9]+/g, ' ').trim().replace(/\s+/g, ' ');
}
function containsFitmentPhrase(text, phrase) {
  const normalized = normalizeFitmentText(phrase);
  return Boolean(normalized) && (' ' + text + ' ').includes(' ' + normalized + ' ');
}
function fitmentIncludesYear(fitment, year) {
  const source = String(fitment || '').toLocaleLowerCase();
  const ranges = [...source.matchAll(/\b(19\d{2}|20\d{2})\s*(?:-|–|to|through)\s*(19\d{2}|20\d{2})\b/g)];
  // A reversed range is malformed listing data; never treat either endpoint as a valid exact year.
  if (ranges.some(range => Number(range[1]) > Number(range[2]))) return false;
  const exact = new RegExp('(^|[^0-9])' + year + '([^0-9]|$)');
  if (exact.test(source)) return true;
  for (const range of ranges) {
    const start = Number(range[1]), end = Number(range[2]);
    if (year >= start && year <= end) return true;
  }
  return false;
}
function explicitFitmentValue(raw, field) {
  const match = String(raw || '').match(new RegExp('(?:^|[;,\\n])\\s*' + field + '\\s*:\\s*([^;,\\n]+)', 'i'));
  return match ? normalizeFitmentText(match[1]) : '';
}
function matchesExplicitVariant(raw, field, vehicleValue) {
  const declared = explicitFitmentValue(raw, field);
  if (!declared) return true;
  const requested = normalizeFitmentText(vehicleValue);
  return Boolean(requested) && (declared === requested || declared.split(' ').every(token => requested.split(' ').includes(token)));
}
function matchesVehicleFitment(listing, vehicle) {
  if (!listing || !vehicle || !Number.isInteger(Number(vehicle.year))) return false;
  const raw = String(listing.fitment || '');
  if (!raw.trim() || !fitmentIncludesYear(raw, Number(vehicle.year))) return false;
  const text = normalizeFitmentText(raw);
  return containsFitmentPhrase(text, vehicle.make) && containsFitmentPhrase(text, vehicle.model) &&
    matchesExplicitVariant(raw, 'trim', vehicle.trim) && matchesExplicitVariant(raw, 'engine', vehicle.engine);
}
function filterListingsForVehicle(listings, vehicle) {
  return (Array.isArray(listings)?listings:[]).filter(item=>matchesVehicleFitment(item,vehicle));
}
module.exports={validateVehicle,normalizeVehicle,vehicleLabel,normalizeFitmentText,fitmentIncludesYear,matchesVehicleFitment,filterListingsForVehicle};
