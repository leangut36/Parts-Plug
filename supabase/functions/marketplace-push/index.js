import { createClient } from 'npm:@supabase/supabase-js@2.49.4';
import webpush from 'npm:web-push@3.6.7';
import { pushEndpoint } from './endpoint.mjs';
import { timingSafeEqual } from 'node:crypto';

function secretMatches(received, expected) {
  if (!received || !expected) return false;
  const encode = new TextEncoder();
  const left = encode.encode(received);
  const right = encode.encode(expected);
  return left.length === right.length && timingSafeEqual(left, right);
}

const json = (body, status = 200) => Response.json(body, {
  status,
  headers: { 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store' },
});

Deno.serve(async request => {
  const publicKey = Deno.env.get('MARKETPLACE_VAPID_PUBLIC');
  const privateKey = Deno.env.get('MARKETPLACE_VAPID_PRIVATE');
  const subject = Deno.env.get('MARKETPLACE_VAPID_SUBJECT');
  const secret = Deno.env.get('MARKETPLACE_PUSH_WEBHOOK_SECRET');
  const configured = publicKey && privateKey && subject && secret;
  if (request.method === 'GET') return json({ publicKey: configured ? publicKey : null });
  if (request.method !== 'POST') return json({}, 405);
  if (!secretMatches(request.headers.get('x-partsplug-push-secret'), secret)) return json({}, 401);
  if (!configured) return json({}, 503);

  const event = await request.json().catch(() => null);
  if (event?.type !== 'INSERT' || event.schema !== 'public' || event.table !== 'listing_messages') return json({}, 400);
  const id = event.record?.id;
  if (typeof id !== 'string' || !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id)) return json({}, 400);

  const admin = createClient(Deno.env.get('SUPABASE_URL'), Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'));
  const { data: message, error: messageError } = await admin.from('listing_messages')
    .select('sender,buyer,listings(user_id)').eq('id', id).maybeSingle();
  if (messageError) return json({}, 500);
  if (!message?.listings?.user_id) return json({});
  const recipient = message.sender === message.buyer ? message.listings.user_id : message.buyer;
  if (recipient === message.sender) return json({});
  const { data: subscriptions, error } = await admin.from('push_subscriptions')
    .select('endpoint,p256dh,auth_key').eq('user_id', recipient).order('created_at', { ascending: false }).limit(10);
  if (error) return json({}, 500);

  const results = await Promise.all(subscriptions.map(async subscription => {
    const endpoint = pushEndpoint(subscription.endpoint);
    if (!endpoint) return false;
    try {
      await webpush.sendNotification({
        endpoint,
        keys: { p256dh: subscription.p256dh, auth: subscription.auth_key },
      }, '{}', {
        vapidDetails: { subject, publicKey, privateKey },
        TTL: 180,
        timeout: 5000,
        topic: 'partsplug-message',
      });
      return true;
    } catch (failure) {
      if (failure.statusCode === 404 || failure.statusCode === 410) {
        await admin.from('push_subscriptions').delete().eq('user_id', recipient).eq('endpoint', subscription.endpoint);
      }
      return false;
    }
  }));
  return json({ delivered: results.filter(Boolean).length });
});
