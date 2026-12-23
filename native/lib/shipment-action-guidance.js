'use strict';

function shipmentActionGuidance(order, attention, integrity) {
  const role = order?.role === 'seller' ? 'seller' : order?.role === 'buyer' ? 'buyer' : null;
  const status = String(order?.status || '').toLowerCase();
  if (!role || !order?.id) return { state: 'unavailable', title: '', detail: '' };
  if (['delivered', 'cancelled', 'refunded'].includes(status) || attention?.state === 'complete') {
    return { state: 'complete', title: 'No shipment action needed', detail: 'This order is no longer awaiting shipment activity.' };
  }
  const warnings = Array.isArray(integrity?.issues) ? integrity.issues.filter(issue => issue?.severity === 'warning') : [];
  if (warnings.length) {
    return { state: 'review_tracking', title: 'Review shipment details', detail: 'Carrier or tracking information is inconsistent. Compare the order record with the latest recorded shipment event before taking action.' };
  }
  switch (attention?.state) {
    case 'awaiting_dispatch':
      return role === 'seller'
        ? { state: 'add_tracking', title: 'Add shipment tracking', detail: 'Record the carrier and tracking number after handing the package to the carrier.' }
        : { state: 'contact_seller', title: 'Waiting for seller dispatch', detail: 'Tracking has not been recorded yet. Contact the seller if the advertised handling window has passed.' };
    case 'follow_up':
      return { state: 'check_carrier', title: 'Check carrier progress', detail: 'No newer shipment event has been recorded for at least 72 hours. Check the carrier directly; PartsPlug does not receive carrier scans.' };
    case 'tracking_recorded':
      return { state: 'monitor', title: 'Shipment tracking recorded', detail: 'Continue monitoring the carrier directly. Recorded tracking does not confirm a carrier scan.' };
    case 'tracking_unavailable':
      return { state: 'check_order', title: 'Check order activity', detail: 'The order has no usable tracking event. Review the order timeline for the latest update.' };
    default:
      return { state: 'unavailable', title: 'Shipment guidance unavailable', detail: 'There is not enough verified order activity to recommend a next step.' };
  }
}

module.exports = { shipmentActionGuidance };
