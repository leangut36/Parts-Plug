import Stripe from 'npm:stripe@23.2.0';
import { createClient } from 'npm:@supabase/supabase-js@2.49.4';
import { checkoutResult, refundResult, sessionParams, testSecret, uuidPattern } from './session.mjs';

Deno.serve(async request => {
  const key = Deno.env.get('MARKETPLACE_STRIPE_TEST_KEY');
  const webhookSecret = Deno.env.get('MARKETPLACE_STRIPE_TEST_WEBHOOK_SECRET');
  const returnPath = Deno.env.get('MARKETPLACE_STRIPE_TEST_RETURN_URL');
  const returnUrl = URL.canParse(returnPath ?? '') ? new URL(returnPath) : null;
  const origin = request.headers.get('origin');
  const trustedOrigin = !origin || origin === returnUrl?.origin;
  const headers = {
    'Access-Control-Allow-Origin': returnUrl?.origin || 'null',
    'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Cache-Control': 'no-store',
    'Vary': 'Origin',
  };
  const json = (body, status = 200) => Response.json(body, { status, headers });
  if (request.method === 'OPTIONS') return new Response(null, { status: trustedOrigin ? 204 : 403, headers });
  if (request.method !== 'POST') return json({}, 405);
  if (!testSecret(key) || !webhookSecret) return json({ error: 'Sandbox is unavailable' }, 503);
  const stripe = new Stripe(key, { apiVersion: '2026-11-18.endive' });
  const admin = createClient(Deno.env.get('SUPABASE_URL'), Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'));

  const signature = request.headers.get('stripe-signature');
  if (signature) {
    let event;
    try {
      event = await stripe.webhooks.constructEventAsync(await request.text(), signature, webhookSecret);
    } catch {
      return json({ error: 'Invalid signature' }, 400);
    }
    const checkout = checkoutResult(event);
    const refund = refundResult(event);
    if (checkout || refund) {
      const { error } = await admin.rpc(checkout ? 'finish_sandbox_checkout' : 'record_sandbox_refund', checkout || refund);
      if (error) return json({ error: 'Reservation could not be reconciled' }, 500);
    }
    return json({ received: true });
  }

  if (!trustedOrigin || returnUrl?.protocol !== 'https:' || returnUrl.search || returnUrl.hash
    || returnUrl.username || returnUrl.password) return json({ error: 'Sandbox is unavailable' }, 403);
  const authorization = request.headers.get('authorization')?.match(/^Bearer (\S+)$/i)?.[1];
  if (!authorization) return json({ error: 'Sign in first' }, 401);
  const { data: auth, error: authError } = await admin.auth.getUser(authorization);
  if (authError || !auth.user || auth.user.is_anonymous) return json({ error: 'Sign in first' }, 401);
  const body = await request.json().catch(() => null);
  if (typeof body?.listingId !== 'string' || !uuidPattern.test(body.listingId)) return json({ error: 'Invalid listing' }, 400);

  try {
    const { data: testListing, error: listingError } = await admin.from('sandbox_checkout_listings')
      .select('stripe_destination').eq('listing_id', body.listingId).maybeSingle();
    if (listingError || !testListing) return json({ error: 'Test listing unavailable' }, 404);
    const account = await stripe.v2.core.accounts.retrieve(testListing.stripe_destination, { include: ['configuration.recipient'] });
    if (account.livemode !== false || account.configuration?.recipient?.capabilities?.stripe_balance?.stripe_transfers?.status !== 'active') {
      return json({ error: 'Seller sandbox account is unavailable' }, 409);
    }
    const { data: reservation, error } = await admin.rpc('reserve_sandbox_checkout', {
      p_listing: body.listingId, p_buyer: auth.user.id,
    });
    if (error || !reservation || reservation.stripe_destination !== testListing.stripe_destination) {
      return json({ error: 'Test listing unavailable or reserved' }, 409);
    }
    const params = sessionParams(reservation, returnUrl.href);
    if (params.expires_at * 1000 <= Date.now()) return json({ error: 'Checkout has expired' }, 409);
    const session = await stripe.checkout.sessions.create(params, { idempotencyKey: 'partsplug-sandbox-' + reservation.id });
    if (session.livemode !== false || !session.url || new URL(session.url).origin !== 'https://checkout.stripe.com') {
      return json({ error: 'Sandbox checkout is unavailable' }, 502);
    }
    return json({ url: session.url });
  } catch {
    return json({ error: 'Sandbox checkout is unavailable' }, 502);
  }
});
