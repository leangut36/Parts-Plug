# PartsPlug Native (Expo)

This is the first native Expo foundation, separate from the existing GitHub Pages PWA.

## Local setup

1. Install Node.js 20 or newer.
2. From this directory, install dependencies:

   ```sh
   npm install
   ```

3. Copy `.env.example` to `.env` and set the Supabase project URL and **publishable** key. Never use a service-role or secret key in an Expo public environment variable.
4. Start Expo:

   ```sh
   npx expo start
   ```

5. Scan the QR code with a compatible Expo Go client, or run on an installed iOS/Android simulator.

## Included native flow

- Existing Supabase email/password sign-in and account creation.
- Persisted auth session using AsyncStorage.
- Seller profile onboarding/editing against `public.seller_profiles`.
- Fulfillment preference (shipping, local pickup, both).
- Handling time validation and profile field limits.
- Authenticated upsert keyed by `user_id`; the existing Supabase RLS policies remain the access boundary.

## Current limits

This is a native onboarding foundation, not a complete native marketplace. No native checkout, real carrier label purchase, push delivery, or app-store build is configured. No EAS project has been linked. Expo Go/device validation is still required. The PWA remains the existing web experience.

## Tests

```sh
node --test test/*.test.cjs
```

The tests cover profile validation, safe public-key configuration, authenticated profile upsert wiring, and JSON configuration. They do not replace Supabase authenticated integration tests or physical-device tests.
