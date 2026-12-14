const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
test('Expo native app uses public environment configuration, not embedded service secrets', () => {
 const app = fs.readFileSync(path.join(root,'App.js'),'utf8');
 assert.match(app,/EXPO_PUBLIC_SUPABASE_URL/);
 assert.match(app,/EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY/);
 assert.doesNotMatch(app,/service_role|sb_secret_/i);
});
test('seller onboarding writes only the authenticated user profile through Supabase RLS', () => {
 const app = fs.readFileSync(path.join(root,'App.js'),'utf8');
 assert.match(app,/user_id:\s*session\.user\.id/);
 assert.match(app,/from\('seller_profiles'\)\.upsert/);
 assert.match(app,/onConflict:\s*'user_id'/);
});
test('Expo app config and package manifest are valid JSON', () => {
 for (const file of ['app.json','package.json']) assert.doesNotThrow(()=>JSON.parse(fs.readFileSync(path.join(root,file),'utf8')));
});
