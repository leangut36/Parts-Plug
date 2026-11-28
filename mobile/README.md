# PartsPlug mobile development

The Capacitor wrapper packages the marketplace's root web application. It deliberately omits browser-only installation controls. It uses the same Supabase project and needs Internet access for marketplace data and sign-in.

From this directory, run the following with Node 22 or newer.

```sh
npm ci
npm run build
npx cap add android
npx cap add ios
npm run sync
```

Generate each platform once. Then run `npm run sync` after web source changes. Use `npx cap open android` for Android Studio or `npx cap open ios` for Xcode on macOS.

Before distributing builds, test device sign-in and authentication redirects, camera and photo access, external tracking links, and app lifecycle behavior. Configure signing and store distribution separately.
