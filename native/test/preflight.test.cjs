const test = require('node:test');
const assert = require('node:assert/strict');
const { inspectProject } = require('../scripts/preflight.cjs');

const appConfig = { expo: { name:'PartsPlug', slug:'partsplug', scheme:'partsplug', ios:{bundleIdentifier:'com.partsplug.marketplace'}, android:{package:'com.partsplug.marketplace'}, plugins:['expo-notifications',['expo-image-picker',{photosPermission:'Allow PartsPlug to select listing and dispute photos.'}]] } };
const packageJson = { main:'node_modules/expo/AppEntry.js', dependencies:{ expo:'~54.0.0', react:'19.1.0', 'react-native':'0.81.4', '@supabase/supabase-js':'^2.57.4', 'expo-notifications':'~0.32.12', 'expo-image-picker':'~17.0.8', 'expo-image-manipulator':'~14.0.7' } };
const env = { EXPO_PUBLIC_SUPABASE_URL:'https://example.supabase.co', EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY:'sb_publishable_test' };

test('accepts complete Expo and Supabase runtime configuration', () => {
  assert.equal(inspectProject({appConfig,packageJson,env,nodeMajor:22}).ok,true);
});
test('rejects unsupported Node versions', () => {
  assert.match(inspectProject({appConfig,packageJson,env,nodeMajor:18}).errors.join(' '),/Node.js 20/);
});
test('requires both public Supabase runtime values', () => {
  const result = inspectProject({appConfig,packageJson,env:{},nodeMajor:22});
  assert.equal(result.ok,false);
  assert.equal(result.errors.filter(x=>x.includes('EXPO_PUBLIC')).length,2);
});
test('requires native identifiers and notification plugin', () => {
  const broken = {expo:{...appConfig.expo,ios:{},android:{},plugins:[]}};
  const errors = inspectProject({appConfig:broken,packageJson,env,nodeMajor:22}).errors.join(' ');
  assert.match(errors,/bundleIdentifier/);
  assert.match(errors,/Android package/);
  assert.match(errors,/expo-notifications/);
  assert.match(errors,/expo-image-picker/);
});
test('detects missing Expo-native dependencies', () => {
  const broken = {...packageJson,dependencies:{expo:'~54.0.0'}};
  assert.match(inspectProject({appConfig,packageJson:broken,env,nodeMajor:22}).errors.join(' '),/react-native/);
});
test('rejects image picker without an explicit native photo permission message', () => {
  const broken = {expo:{...appConfig.expo,plugins:['expo-notifications','expo-image-picker']}};
  assert.match(inspectProject({appConfig:broken,packageJson,env,nodeMajor:22}).errors.join(' '),/photosPermission/);
});
test('accepts plugin option arrays and rejects blank permission copy', () => {
  const blank = {expo:{...appConfig.expo,plugins:['expo-notifications',['expo-image-picker',{photosPermission:'  '}]]}};
  assert.match(inspectProject({appConfig:blank,packageJson,env,nodeMajor:22}).errors.join(' '),/photosPermission/);
});

test('rejects React and React Native versions outside the Expo SDK 54 baseline', () => {
  const drifted = {...packageJson,dependencies:{...packageJson.dependencies,react:'18.2.0','react-native':'0.74.0'}};
  const errors = inspectProject({appConfig,packageJson:drifted,env,nodeMajor:22}).errors.join(' ');
  assert.match(errors,/react must match the PartsPlug Expo SDK 54 baseline/);
  assert.match(errors,/react-native must match the PartsPlug Expo SDK 54 baseline/);
});
test('rejects an Expo SDK version drift before native compilation', () => {
  const drifted = {...packageJson,dependencies:{...packageJson.dependencies,expo:'~53.0.0'}};
  assert.match(inspectProject({appConfig,packageJson:drifted,env,nodeMajor:22}).errors.join(' '),/expo must match the PartsPlug Expo SDK 54 baseline/);
});

test('rejects patch-level dependency drift instead of accepting a different native baseline', () => {
  const drifted = {...packageJson,dependencies:{...packageJson.dependencies,expo:'~54.0.1',react:'19.1.1','react-native':'0.81.5'}};
  const errors = inspectProject({appConfig,packageJson:drifted,env,nodeMajor:22}).errors.join(' ');
  assert.match(errors,/expo must match the PartsPlug Expo SDK 54 baseline/);
  assert.match(errors,/react must match the PartsPlug Expo SDK 54 baseline/);
  assert.match(errors,/react-native must match the PartsPlug Expo SDK 54 baseline/);
});
