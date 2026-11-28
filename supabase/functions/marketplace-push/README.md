# Marketplace Web Push

Deploy this function with gateway JWT verification disabled. GET returns the public VAPID key and POST checks its own webhook secret. Configure the function secrets `MARKETPLACE_VAPID_PUBLIC`, `MARKETPLACE_VAPID_PRIVATE`, `MARKETPLACE_VAPID_SUBJECT` and `MARKETPLACE_PUSH_WEBHOOK_SECRET`. Use a valid mailto or HTTPS contact for the VAPID subject.

Create a Supabase Database Webhook for inserts on `public.listing_messages`. Send it to `/functions/v1/marketplace-push` with the matching secret in the `x-partsplug-push-secret` header. Enable alerts from a signed-in account and test with the browser tab closed. The service worker shows a generic notification. The function sends no message or listing text to the push provider.
