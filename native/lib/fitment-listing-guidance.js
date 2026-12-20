'use strict';

function inspectSellerFitment(value) {
  const raw = String(value || '').normalize('NFKC').trim();
  if (!raw) return { level: 'warning', code: 'missing', message: 'Add year, make and model fitment so buyers can find this part from their garage.' };
  const range = raw.match(/\\b(19\\d{2}|20\\d{2})\\s*(?:-|–|to|through)\\s*(19\\d{2}|20\\d{2})\\b/i);
  const hasYear = Boolean(range || /\\b(?:19|20)\\d{2}\\b/.test(raw));
  if (range && Number(range[1]) > Number(range[2])) {
    return { level: 'error', code: 'reversed_year_range', message: 'The fitment year range runs backwards. Put the earlier model year first.' };
  }
  const withoutRanges = raw.replace(/\\b(?:19|20)\\d{2}\\s*(?:-|–|to|through)\\s*(?:19|20)\\d{2}\\b/gi, ' ');
  const afterYear = withoutRanges.replace(/\\b(?:19|20)\\d{2}\\b/g, ' ');
  const tokens = afterYear.replace(/[;,/|]+/g, ' ').trim().split(/\\s+/).filter(Boolean);
  if (!hasYear) return { level: 'warning', code: 'year_missing', message: 'Include at least one model year or a year range (for example, 2016–2020).' };
  if (tokens.length < 2) return { level: 'warning', code: 'make_model_missing', message: 'Add both vehicle make and model after the year (for example, 2018 BMW X3).' };
  if (!/(?:\\btrim\\s*:|\\bengine\\s*:)/i.test(raw)) {
    return { level: 'info', code: 'variants_unconfirmed', message: 'Year, make and model are present. Add “trim:” or “engine:” restrictions if this part only fits specific variants.' };
  }
  return { level: 'success', code: 'structured', message: 'Fitment includes a year and vehicle identifiers. Buyers should still confirm exact compatibility before ordering.' };
}

module.exports = { inspectSellerFitment };
