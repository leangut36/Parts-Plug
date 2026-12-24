'use strict';
const { CARRIERS } = require('./shipping');
function validateTrackingCorrection(order, carrier, trackingNumber) {
 const id = typeof order?.id === 'string' ? order.id.trim() : '';
 if (!id || order.role !== 'seller' || order.status !== 'shipped' || order.testMode !== true) return { ok:false, error:'Only the seller can correct tracking on a shipped test order.' };
 const normalizedCarrier = CARRIERS.find(value => value.toLowerCase() === String(carrier || '').trim().toLowerCase());
 const tracking = String(trackingNumber || '').trim().replace(/[ -]/g,'').toUpperCase();
 if (!normalizedCarrier) return { ok:false, error:'Choose UPS, USPS, FedEx or DHL.' };
 if (!/^[A-Z0-9]{8,40}$/.test(tracking)) return { ok:false, error:'Tracking numbers must contain 8–40 letters or numbers.' };
 return { ok:true, value:{ p_order:id, p_carrier:normalizedCarrier, p_tracking:tracking } };
}
module.exports={validateTrackingCorrection};
