'use strict';

const SELLER_DIRECTORY_PAGE_SIZE = 50;

function sellerDirectoryPageRange(page, pageSize = SELLER_DIRECTORY_PAGE_SIZE) {
  const safePage = Number.isInteger(page) && page >= 0 ? page : 0;
  const safeSize = Number.isInteger(pageSize) && pageSize > 0 && pageSize <= 100 ? pageSize : SELLER_DIRECTORY_PAGE_SIZE;
  return { from: safePage * safeSize, to: (safePage + 1) * safeSize - 1 };
}

function mergeSellerDirectoryPages(existing, incoming) {
  const rows = [...(Array.isArray(existing) ? existing : []), ...(Array.isArray(incoming) ? incoming : [])];
  const seen = new Set();
  return rows.filter(row => {
    const id = typeof row?.user_id === 'string' ? row.user_id.trim() : '';
    if (!id || seen.has(id)) return false;
    seen.add(id);
    return true;
  });
}

module.exports = { SELLER_DIRECTORY_PAGE_SIZE, sellerDirectoryPageRange, mergeSellerDirectoryPages };
