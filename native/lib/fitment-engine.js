'use strict';

function normalizeEngineCode(value) {
  if (typeof value !== 'string') return '';
  return value.trim().toUpperCase().replace(/\s+/g, '');
}

function garageEngineCode(garage) {
  if (!garage || typeof garage !== 'object') return '';
  let specs = garage.specs;
  if (typeof specs === 'string') {
    try { specs = JSON.parse(specs); } catch { specs = {}; }
  }
  if (!specs || typeof specs !== 'object' || Array.isArray(specs)) specs = {};
  const engine = specs.engine;
  const candidate = (engine && typeof engine === 'object' ? engine.model : engine)
    || specs.engine_model || garage.engine || '';
  return normalizeEngineCode(candidate);
}

module.exports = { normalizeEngineCode, garageEngineCode };
