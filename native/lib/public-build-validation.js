'use strict';

// Validate a community build before it can be published publicly.
// This is deliberately a pure client-side guard; database RLS must still enforce ownership.
const LIMITS = Object.freeze({ title: 80, description: 2000, photos: 12 });

function validatePublicBuild(input) {
  const row = input && typeof input === 'object' && !Array.isArray(input) ? input : {};
  const errors = [];
  const title = typeof row.title === 'string' ? row.title.trim() : '';
  const description = typeof row.description === 'string' ? row.description.trim() : '';
  const vehicle = row.vehicle && typeof row.vehicle === 'object' ? row.vehicle : {};
  const make = typeof vehicle.make === 'string' ? vehicle.make.trim() : '';
  const model = typeof vehicle.model === 'string' ? vehicle.model.trim() : '';
  const year = Number(vehicle.year);
  const photos = Array.isArray(row.photos) ? row.photos : [];

  if (!title) errors.push({ field: 'title', code: 'required', message: 'Add a title for this build.' });
  else if (title.length > LIMITS.title) errors.push({ field: 'title', code: 'too_long', message: 'Build titles must be 80 characters or fewer.' });
  if (!make) errors.push({ field: 'vehicle.make', code: 'required', message: 'Add the vehicle make.' });
  if (!model) errors.push({ field: 'vehicle.model', code: 'required', message: 'Add the vehicle model.' });
  if (!Number.isInteger(year) || year < 1886 || year > new Date().getUTCFullYear() + 1) {
    errors.push({ field: 'vehicle.year', code: 'invalid', message: 'Enter a valid vehicle year.' });
  }
  if (!description) errors.push({ field: 'description', code: 'required', message: 'Describe the build before publishing.' });
  else if (description.length > LIMITS.description) errors.push({ field: 'description', code: 'too_long', message: 'Descriptions must be 2,000 characters or fewer.' });
  if (photos.length < 1) errors.push({ field: 'photos', code: 'required', message: 'Add at least one build photo.' });
  else if (photos.length > LIMITS.photos) errors.push({ field: 'photos', code: 'too_many', message: 'A build can contain up to 12 photos.' });
  const validPhotos = photos.every(photo => typeof photo === 'string' && /^https:\/\//i.test(photo.trim()));
  if (photos.length && !validPhotos) errors.push({ field: 'photos', code: 'invalid_url', message: 'Build photos must use HTTPS URLs.' });

  return {
    valid: errors.length === 0,
    errors,
    normalized: { title, description, vehicle: { year, make, model }, photos: photos.map(photo => typeof photo === 'string' ? photo.trim() : photo) }
  };
}

module.exports = { validatePublicBuild, PUBLIC_BUILD_LIMITS: LIMITS };
