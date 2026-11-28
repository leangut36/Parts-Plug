export const uuidPattern = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;

export function testSecret(key) {
  return /^(?:sk|rk)_test_[A-Za-z0-9]+$/.test(key || '');
}

export function sessionParams(reservation, returnUrl) {
  const cents = reservation.item_subtotal_cents;
  if (!Number.isInteger(cents) || cents < 50 || cents > 99999999) throw new Error('Invalid listing price');
  if (!/^acct_[A-Za-z0-9]+$/.test(reservation.stripe_destination)) throw new Error('Invalid seller account');
  return {
    mode: 'payment',
    payment_method_types: ['card'],
    success_url: returnUrl + '?sandboxCheckout=1&orders=1',
    cancel_url: returnUrl + '?sandboxCheckout=1',
    expires_at: Math.floor(Date.parse(reservation.created_at) / 1000) + 45 * 60,
    integration_identifier: 'partsplug-sandbox-pmkqjtrz',
    metadata: { partsplug_reservation: reservation.id },
    line_items: [{
      quantity: 1,
      price_data: { currency: 'usd', unit_amount: cents, product_data: { name: reservation.item_title } },
    }],
    payment_intent_data: {
      metadata: { partsplug_reservation: reservation.id },
      application_fee_amount: Math.floor((cents + 5) / 10),
      transfer_data: { destination: reservation.stripe_destination },
    },
  };
}

export function checkoutResult(event) {
  const session = event.data?.object;
  const id = session?.metadata?.partsplug_reservation;
  if (event.livemode !== false || session?.livemode !== false || session?.mode !== 'payment'
    || !/^cs_test_[A-Za-z0-9]+$/.test(session?.id || '') || !uuidPattern.test(id || '')
    || session.currency !== 'usd' || !Number.isInteger(session.amount_total)) return null;

  const paid = ['checkout.session.completed', 'checkout.session.async_payment_succeeded'].includes(event.type)
    && session.payment_status === 'paid';
  const expired = event.type === 'checkout.session.expired' && session.status === 'expired' && session.payment_status === 'unpaid';
  if ((!paid && !expired) || (paid && !/^pi_[A-Za-z0-9]+$/.test(session.payment_intent || ''))) return null;
  return { p_reservation: id, p_session: session.id, p_amount: session.amount_total,
    p_paid: paid, p_intent: paid ? session.payment_intent : null };
}

export function refundResult(event) {
  const charge = event.data?.object;
  const id = charge?.metadata?.partsplug_reservation;
  if (event.type !== 'charge.refunded' || event.livemode !== false || charge?.livemode !== false
    || charge.refunded !== true || charge.currency !== 'usd' || charge.amount !== charge.amount_refunded
    || !Number.isInteger(charge.amount_refunded) || !uuidPattern.test(id || '')
    || !/^pi_[A-Za-z0-9]+$/.test(charge.payment_intent || '')) return null;
  return { p_reservation: id, p_intent: charge.payment_intent, p_amount: charge.amount_refunded };
}
