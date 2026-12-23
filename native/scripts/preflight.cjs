'use strict';

const fs = require('node:fs');
const path = require('node:path');

function pluginEntry(plugins, name) {
  if (!Array.isArray(plugins)) return null;
  return plugins.find(entry => entry === name || (Array.isArray(entry) && entry[0] === name)) || null;
}

function inspectProject({ appConfig, packageJson, easConfig, nodeMajor = Number(process.versions.node.split('.')[0]), env = {} }) {
  const errors = [];
  const warnings = [];
  if (nodeMajor < 20) errors.push('Node.js 20 or newer is required.');
  const expo = appConfig?.expo;
  if (!expo?.name || !expo?.slug || !expo?.scheme) errors.push('Expo name, slug, and deep-link scheme are required.');
  if (!expo?.ios?.bundleIdentifier) errors.push('iOS bundleIdentifier is missing.');
  if (!expo?.android?.package) errors.push('Android package identifier is missing.');
  if (!pluginEntry(expo?.plugins, 'expo-notifications')) errors.push('expo-notifications must be registered in app.json.');
  const imagePickerPlugin = pluginEntry(expo?.plugins, 'expo-image-picker');
  if (!imagePickerPlugin) errors.push('expo-image-picker must be registered in app.json.');
  else {
    const options = Array.isArray(imagePickerPlugin) ? imagePickerPlugin[1] : null;
    if (typeof options?.photosPermission !== 'string' || !options.photosPermission.trim()) {
      errors.push('expo-image-picker must declare a non-empty photosPermission for native builds.');
    }
  }
  const projectId = expo?.extra?.eas?.projectId;
  if (typeof projectId !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(projectId)) {
    warnings.push('EAS project ID is missing or invalid; native push token registration will remain unavailable until the app is linked with EAS.');
  }
  const deps = packageJson?.dependencies || {};
  for (const name of ['expo', 'react', 'react-native', '@supabase/supabase-js', 'expo-notifications', 'expo-image-picker', 'expo-image-manipulator']) {
    if (!deps[name]) errors.push('Required dependency is missing: ' + name);
  }
  const expected = { expo: /^~54\.0\.0$/, react: /^19\.1\.0$/, 'react-native': /^0\.81\.4$/ };
  for (const [name, pattern] of Object.entries(expected)) {
    if (typeof deps[name] !== 'string' || !pattern.test(deps[name])) {
      errors.push(name + ' must match the PartsPlug Expo SDK 54 baseline (' + pattern.source + ').');
    }
  }
  if (easConfig) {
    const profiles = easConfig.build || {};
    if (!profiles.preview || profiles.preview.distribution !== 'internal') errors.push('EAS preview profile must use internal distribution for demo builds.');
    if (!profiles['development-simulator'] || profiles['development-simulator'].ios?.simulator !== true) errors.push('EAS development-simulator profile must target the iOS simulator.');
  }
  if (packageJson?.main !== 'node_modules/expo/AppEntry.js') warnings.push('Unexpected Expo entry point; verify it before building.');
  if (!env.EXPO_PUBLIC_SUPABASE_URL) errors.push('EXPO_PUBLIC_SUPABASE_URL is not configured.');
  if (!env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY) errors.push('EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY is not configured.');
  return { ok: errors.length === 0, errors, warnings };
}

function run() {
  const root = process.cwd();
  const appConfig = JSON.parse(fs.readFileSync(path.join(root, 'app.json'), 'utf8'));
  const packageJson = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  const easConfig = JSON.parse(fs.readFileSync(path.join(root, 'eas.json'), 'utf8'));
  const result = inspectProject({ appConfig, packageJson, easConfig, env: process.env });
  for (const warning of result.warnings) console.warn('WARN: ' + warning);
  for (const error of result.errors) console.error('ERROR: ' + error);
  if (!result.ok) process.exitCode = 1;
  else console.log('PartsPlug Expo preflight passed. Native plugins, permissions, identifiers, EAS profiles, dependencies, and public Supabase runtime variables are present.');
}

if (require.main === module) run();
module.exports = { inspectProject };
