const test = require('node:test');
const assert = require('node:assert/strict');
const { inspectProject } = require('../scripts/preflight.cjs');

const appConfig = { expo: { name:'PartsPlug', slug:'partsplug', scheme:'partsplug', ios:{bundleIdentifier:'com.partsplug.marketplace'}, android:{package:'com.partsplug.marketplace'}, plugins:['expo-notifications',['expo-image-picker',{photosPermission:'Allow PartsPlug to select listing and dispute photos.'}]], extra:{eas:{projectId:'12345678-1234-4234-8234-123456789abc'}} } };
const packageJson = { main:'node_modules/expo/AppEntry.js', dependencies:{ expo:'~54.0.0', react:'19.1.0', 'react-native':'0.81.4', '@supabase/supabase-js':'^2.57.4', 'expo-notifications':'~0.32.12', 'expo-image-picker':'~17.0.8', 'expo-image-manipulator':'~14.0.7' } };
const easConfig = { build:{ 'development-simulator':{developmentClient:false,distribution:'internal',ios:{simulator:true}}, preview:{distribution:'internal'} } };
const env = { EXPO_PUBLIC_SUPABASE_URL:'https://example.supabase.co', EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY:'sb_publishable_test' };
const inspect = (overrides={}) => inspectProject({appConfig,packageJson,easConfig,env,nodeMajor:22,...overrides});

test('accepts complete Expo, EAS and Supabase runtime configuration', () => assert.equal(inspect().ok,true));
test('rejects unsupported Node versions', () => assert.match(inspect({nodeMajor:18}).errors.join(' '),/Node.js 20/));
test('requires both public Supabase runtime values', () => assert.equal(inspect({env:{}}).errors.filter(x=>x.includes('EXPO_PUBLIC')).length,2));
test('requires native identifiers and notification plugin', () => {
 const broken={expo:{...appConfig.expo,ios:{},android:{},plugins:[]}}; const errors=inspect({appConfig:broken}).errors.join(' ');
 assert.match(errors,/bundleIdentifier/); assert.match(errors,/Android package/); assert.match(errors,/expo-notifications/); assert.match(errors,/expo-image-picker/);
});
test('detects missing Expo-native dependencies', () => assert.match(inspect({packageJson:{...packageJson,dependencies:{expo:'~54.0.0'}}}).errors.join(' '),/react-native/));
test('requires explicit image-picker permission copy', () => {
 const broken={expo:{...appConfig.expo,plugins:['expo-notifications','expo-image-picker']}};
 assert.match(inspect({appConfig:broken}).errors.join(' '),/photosPermission/);
});
test('rejects SDK dependency drift', () => {
 const broken={...packageJson,dependencies:{...packageJson.dependencies,expo:'~53.0.0',react:'18.2.0','react-native':'0.74.0'}};
 const errors=inspect({packageJson:broken}).errors.join(' ');
 assert.match(errors,/expo must match/); assert.match(errors,/react must match/); assert.match(errors,/react-native must match/);
});
test('warns, without blocking preview, when EAS project ID is missing', () => {
 const broken={expo:{...appConfig.expo,extra:{}}}; const result=inspect({appConfig:broken});
 assert.equal(result.ok,true); assert.match(result.warnings.join(' '),/push token registration/);
});
test('rejects missing or incorrectly targeted EAS demo profiles', () => {
 const result=inspect({easConfig:{build:{preview:{distribution:'store'}}}});
 assert.match(result.errors.join(' '),/preview profile/); assert.match(result.errors.join(' '),/development-simulator profile/);
});
test('rejects malformed EAS project IDs as a push-readiness warning', () => {
 const broken={expo:{...appConfig.expo,extra:{eas:{projectId:'not-an-id'}}}}; const result=inspect({appConfig:broken});
 assert.equal(result.ok,true); assert.match(result.warnings.join(' '),/missing or invalid/);
});
