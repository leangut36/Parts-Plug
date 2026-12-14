# PartsPlug

A car-parts marketplace prototype with a Supabase-backed marketplace preview, My Garage, VIN decoding, seller profiles, offers, messaging, community builds, and demo order workflows.

## Open the app

- **Current cloud-backed preview:** https://leangut36.github.io/Parts-Plug/preview/v85/
- **Repository:** https://github.com/leangut36/Parts-Plug

The preview uses the Supabase project configured in `preview/v85/cloud.js`. GitHub Pages must be enabled for the links above to load. The root `index.html` is an older standalone/local prototype and is not the current cloud-backed marketplace experience.

## Important feature limitations

- Checkout and order flows are demo/test only. No live payment processing, Stripe payouts, or real refunds are enabled.
- Shipping preferences and tracking validation exist, but carrier label purchase, carrier webhooks, and independent delivery confirmation are not production integrations.
- Fitment matching is advisory and must not be represented as guaranteed vehicle compatibility.
- Push subscriptions and service-worker handling exist; actual background delivery must be tested on supported devices and browsers.
- The web/PWA is not a certified native iOS or Android app. There is currently no Expo React Native project in this repository.
- The community build gallery stores up to five compressed photos per build.

## Garage

Select **Garage → Add vehicle**. Enter a 17-character VIN and select **Decode & add car**, or take/upload a VIN photo. Confirm the recognized VIN and decoded vehicle before saving. Manual entry is also available. VIN decoding uses NHTSA's public API; browser OCR uses Tesseract.js.

## Architecture

- `preview/v85/`: current Supabase-backed PWA frontend.
- `supabase/`: database migrations and SQL maintenance scripts.
- Root `index.html`: older local/browser prototype.
- `server.js`: experimental Express + SQLite API. It is not the deployed marketplace backend. It uses placeholder `x-user-id` authentication and must not be exposed publicly.

## Security and operations

The public Supabase publishable key is intended for browser use; data access must be enforced by Postgres Row Level Security. Never put a service-role key or other server secret in browser code. Apply migrations in order and review Supabase Security Advisor findings before production use.

Recent security hardening restricts offer replies and dispute notes to order participants, removes redundant push-subscription policies, and uses invoker-rights buyer write RPCs.

## Local checks

Node.js 20+ is recommended for the legacy API and repository checks.

```bash
npm install
npm run check
```

GitHub Pages serves static files only; it does not run Node.js or SQLite.