'use strict';

const HOSTS = Object.freeze({
  'www.ups.com': { carrier: 'UPS', params: ['tracknum'] },
  'tools.usps.com': { carrier: 'USPS', params: ['tLabels'] },
  'www.fedex.com': { carrier: 'FedEx', params: ['trknbr'] },
  'www.dhl.com': { carrier: 'DHL', params: ['tracking-id'] }
});

// Sellers can paste a carrier's HTTPS tracking link instead of manually
// copying its number. Never accept arbitrary hosts or non-HTTPS URLs.
function parseShipmentReference(carrierInput, trackingInput) {
  const enteredCarrier = String(carrierInput || '').trim();
  const raw = String(trackingInput || '').trim();
  if (!raw) return { ok: false, error: 'Enter a tracking number or supported carrier tracking link.' };

  let carrier = enteredCarrier;
  let trackingNumber = raw;
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(raw)) {
    let url;
    try { url = new URL(raw); } catch (_) {
      return { ok: false, error: 'That tracking link is not a valid URL.' };
    }
    if (url.protocol !== 'https:' || url.username || url.password || url.port) {
      return { ok: false, error: 'Use a secure HTTPS tracking link from UPS, USPS, FedEx or DHL.' };
    }
    const source = HOSTS[url.hostname.toLowerCase()];
    if (!source) return { ok: false, error: 'That link is not from a supported carrier.' };
    const value = source.params.map(key => url.searchParams.get(key)).find(Boolean);
    if (!value) return { ok: false, error: 'The carrier link does not contain a tracking number.' };
    if (value.length > 128 || /[\x00-\x1f\x7f]/.test(value)) {
      return { ok: false, error: 'The carrier link contains an invalid tracking number.' };
    }
    if (carrier && carrier.toLowerCase() !== source.carrier.toLowerCase()) {
      return { ok: false, error: 'The selected carrier does not match the pasted tracking link.' };
    }
    carrier = source.carrier;
    trackingNumber = value;
  } else {
    // Apply the same conservative shape checks to manually entered values as
    // to values extracted from carrier URLs. Keep the seller's original
    // spacing for display; downstream URL construction normalizes it.
    const compact = raw.replace(/[ -]/g, '');
    if (raw.length > 128 || /[\x00-\x1f\x7f]/.test(raw) || !/^[A-Z0-9]{8,40}$/i.test(compact)) {
      return { ok: false, error: 'Enter a valid tracking number (8–40 letters or numbers).' };
    }
  }
  return { ok: true, value: { carrier, trackingNumber } };
}

module.exports = { parseShipmentReference };
