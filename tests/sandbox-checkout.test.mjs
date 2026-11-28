import assert from 'node:assert/strict';
import test from 'node:test';
import { sessionParams, testSecret, checkoutResult, refundResult } from '../supabase/functions/marketplace-test-checkout/session.mjs';

const id = '8bb86f5a-c5ba-4700-a2cc-000000000011';
const reservation = {
  id, item_subtotal_cents: 1265, item_title: 'Intake', stripe_destination: 'acct_TestSeller',
  created_at: '2026-11-28T17:00:00Z',
};
const session = { id: 'cs_test_Fixture', livemode: false, mode: 'payment', payment_status: 'paid',
  currency: 'usd', payment_intent: 'pi_Fixture', amount_total: 1265, metadata: { partsplug_reservation: id } };
const event = { livemode: false, type: 'checkout.session.completed', data: { object: session } };

test('only sandbox keys pass the Stripe guard', () => {
  assert.equal(testSecret('sk_test_Fixture'), true);
  assert.equal(testSecret('rk_test_Fixture'), true);
  for (const key of [null, 'sk_live_Fixture', 'rk_live_Fixture', 'pk_test_Fixture']) assert.equal(testSecret(key), false);
});

test('calculates a 10% commission rounded to the cent and routes seller proceeds', () => {
  const params = sessionParams(reservation, 'https://example.com/Parts-Plug/');
  assert.equal(params.line_items[0].price_data.unit_amount, 1265);
  assert.deepEqual(params.payment_intent_data, {
    metadata: { partsplug_reservation: id },
    application_fee_amount: 127, transfer_data: { destination: 'acct_TestSeller' },
  });
  assert.match(params.success_url, /sandboxCheckout=1/);
  assert.throws(() => sessionParams({ ...reservation, item_subtotal_cents: 1 }, 'https://example.com/'));
});

test('only paid sandbox checkout completion can fulfill a reservation', () => {
  assert.deepEqual(checkoutResult(event), { p_reservation: id, p_session: session.id, p_amount: 1265,
    p_paid: true, p_intent: 'pi_Fixture' });
  assert.equal(checkoutResult({ ...event, livemode: true }), null);
  for (const changes of [{ payment_status: 'unpaid' }, { id: 'cs_live_Fixture' },
    { livemode: true }, { metadata: {} }, { currency: 'eur' }]) {
    assert.equal(checkoutResult({ ...event, data: { object: { ...session, ...changes } } }), null);
  }
});

test('expiration releases an unpaid sandbox reservation', () => {
  assert.equal(checkoutResult({ ...event, type: 'checkout.session.expired',
    data: { object: { ...session, status: 'expired', payment_status: 'unpaid' } } }).p_paid, false);
});

test('records only complete sandbox refunds for marketplace payments', () => {
  const charge = { livemode: false, refunded: true, currency: 'usd', amount: 1265, amount_refunded: 1265,
    payment_intent: 'pi_Fixture', metadata: { partsplug_reservation: id } };
  const refund = { type: 'charge.refunded', livemode: false, data: { object: charge } };
  assert.deepEqual(refundResult(refund), { p_reservation: id, p_intent: 'pi_Fixture', p_amount: 1265 });
  assert.equal(refundResult({ ...refund, data: { object: { ...charge, amount_refunded: 100 } } }), null);
  assert.equal(refundResult({ ...refund, livemode: true }), null);
});
