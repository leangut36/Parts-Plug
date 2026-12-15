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
function matchesVehicleFitment(listing, vehicle) {
  if (!listing || !vehicle) return false;
  const fitment=String(listing.fitment||'').toLocaleLowerCase();
  if (!fitment) return false;
  const tokens=[String(vehicle.year),vehicle.make,vehicle.model].map(x=>String(x||'').trim().toLocaleLowerCase()).filter(Boolean);
  return tokens.every(token=>fitment.includes(token));
}
function filterListingsForVehicle(listings, vehicle) {
  return (Array.isArray(listings)?listings:[]).filter(item=>matchesVehicleFitment(item,vehicle));
}
module.exports={validateVehicle,normalizeVehicle,vehicleLabel,matchesVehicleFitment,filterListingsForVehicle};
