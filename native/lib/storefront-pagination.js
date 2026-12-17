'use strict';

const STOREFRONT_PAGE_SIZE = 20;

function storefrontPageRange(page, pageSize = STOREFRONT_PAGE_SIZE) {
  const safePage = Number.isInteger(page) && page >= 0 ? page : 0;
  const safeSize = Number.isInteger(pageSize) && pageSize > 0 && pageSize <= 100 ? pageSize : STOREFRONT_PAGE_SIZE;
  return { from: safePage * safeSize, to: (safePage + 1) * safeSize - 1 };
}

function mergeStorefrontPages(current, incoming) {
  const rows = new Map();
  for (const row of [...(Array.isArray(current) ? current : []), ...(Array.isArray(incoming) ? incoming : [])]) {
    if (row && row.id !== undefined && row.id !== null) rows.set(String(row.id), row);
  }
  return [...rows.values()];
}

module.exports = { STOREFRONT_PAGE_SIZE, storefrontPageRange, mergeStorefrontPages };
