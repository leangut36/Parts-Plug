'use strict';

const fs = require('node:fs');
const path = require('node:path');

function pluginEntry(plugins, name) {
  if (!Array.isArray(plugins)) return null;
  return plugins.find(entry => entry === name || (Array.isArray(entry) && entry[0] === name)) || null;
}

function inspectProject({ appConfig, packageJson, nodeMajor = Number(process.versions.node.split('.')[0]), env = {} }) {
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
  const deps = packageJson?.dependencies || {};
  for (const name of ['expo', 'react', 'react-native', '@supabase/supabase-js', 'expo-notifications', 'expo-image-picker', 'expo-image-manipulator']) {
    if (!deps[name]) errors.push('Required dependency is missing: ' + name);
  }
  // Expo SDK 54 is pinned to React 19.1 and React Native 0.81. Reject
  // obvious package drift before native compilation rather than failing in EAS/Xcode.
  const expected = { expo: /^~54\\.0\\.0$/, react: /^19\\.1\\.0$/, 'react-native': /^0\\.81\\.4$/ };
  for (const [name, pattern] of Object.entries(expected)) {
    if (typeof deps[name] !== 'string' || !pattern.test(deps[name])) {
      errors.push(name + ' must match the PartsPlug Expo SDK 54 baseline (' + pattern.source + ').');
    }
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
  const result = inspectProject({ appConfig, packageJson, env: process.env });
  for (const warning of result.warnings) console.warn('WARN: ' + warning);
  for (const error of result.errors) console.error('ERROR: ' + error);
  if (!result.ok) process.exitCode = 1;
  else console.log('PartsPlug Expo preflight passed. Native plugins, permissions, identifiers, dependencies, and public Supabase runtime variables are present.');
}

if (require.main === module) run();
module.exports = { inspectProject };
