'use strict';

const DEFAULTS = Object.freeze({
  page: 1,
  limit: 20,
  maxLimit: 100,
});

/**
 * Parse query string pagination/sort into a normalized object.
 */
function parsePagination(query = {}) {
  const page = Math.max(1, parseInt(query.page, 10) || DEFAULTS.page);
  const limit = Math.min(
    DEFAULTS.maxLimit,
    Math.max(1, parseInt(query.limit, 10) || DEFAULTS.limit),
  );
  const skip = (page - 1) * limit;

  let sort = { createdAt: -1 };
  if (typeof query.sort === 'string' && query.sort.length) {
    sort = {};
    // support "field" (asc) or "-field" (desc) or "field1,-field2"
    for (const part of query.sort.split(',')) {
      const k = part.trim();
      if (!k) continue;
      if (k.startsWith('-')) sort[k.slice(1)] = -1;
      else sort[k] = 1;
    }
    if (Object.keys(sort).length === 0) sort = { createdAt: -1 };
  }

  return { page, limit, skip, sort };
}

function buildPaginationMeta({ page, limit, total }) {
  return {
    page,
    limit,
    total,
    totalPages: Math.max(1, Math.ceil(total / limit)),
    hasNext: page * limit < total,
    hasPrev: page > 1,
  };
}

module.exports = { parsePagination, buildPaginationMeta, DEFAULTS };
