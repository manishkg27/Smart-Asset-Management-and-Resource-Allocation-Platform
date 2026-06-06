'use strict';

const ApiError = require('../../src/utils/ApiError');
const ApiResponse = require('../../src/utils/ApiResponse');
const { parsePagination, buildPaginationMeta } = require('../../src/utils/pagination');
const { pick } = require('../../src/utils/pick');
const { slugify, uniqueSlug } = require('../../src/utils/slugify');

describe('ApiError', () => {
  test('creates an operational error with defaults', () => {
    const err = ApiError.badRequest('oops');
    expect(err.statusCode).toBe(400);
    expect(err.message).toBe('oops');
    expect(err.isOperational).toBe(true);
  });

  test('unauthorized factory', () => {
    const err = ApiError.unauthorized();
    expect(err.statusCode).toBe(401);
  });

  test('conflict carries field errors', () => {
    const err = ApiError.conflict('dup', [{ field: 'email', message: 'exists' }]);
    expect(err.statusCode).toBe(409);
    expect(err.errors[0].field).toBe('email');
  });

  test('internal marks as non-operational', () => {
    const err = ApiError.internal();
    expect(err.statusCode).toBe(500);
    expect(err.isOperational).toBe(false);
  });
});

describe('ApiResponse', () => {
  test('builds a success envelope', () => {
    const r = new ApiResponse(200, { a: 1 }, 'OK', { total: 1 });
    expect(r.success).toBe(true);
    expect(r.statusCode).toBe(200);
    expect(r.data).toEqual({ a: 1 });
    expect(r.meta).toEqual({ total: 1 });
  });
});

describe('parsePagination', () => {
  test('applies defaults', () => {
    const p = parsePagination({});
    expect(p.page).toBe(1);
    expect(p.limit).toBe(20);
    expect(p.skip).toBe(0);
    expect(p.sort).toEqual({ createdAt: -1 });
  });

  test('parses custom values', () => {
    const p = parsePagination({ page: '3', limit: '5', sort: 'name,-createdAt' });
    expect(p.page).toBe(3);
    expect(p.limit).toBe(5);
    expect(p.skip).toBe(10);
    expect(p.sort).toEqual({ name: 1, createdAt: -1 });
  });

  test('clamps limit to maxLimit', () => {
    const p = parsePagination({ limit: '500' });
    expect(p.limit).toBe(100);
  });
});

describe('buildPaginationMeta', () => {
  test('produces correct totals', () => {
    const m = buildPaginationMeta({ page: 2, limit: 10, total: 25 });
    expect(m.totalPages).toBe(3);
    expect(m.hasNext).toBe(true);
    expect(m.hasPrev).toBe(true);
  });
});

describe('pick', () => {
  test('returns only the selected keys', () => {
    expect(pick({ a: 1, b: 2, c: 3 }, ['a', 'c'])).toEqual({ a: 1, c: 3 });
  });
  test('handles null/undefined input', () => {
    expect(pick(null, ['a'])).toEqual({});
  });
});

describe('slugify', () => {
  test('produces clean kebab-case', () => {
    expect(slugify('Hello World!!')).toBe('hello-world');
  });
  test('appends a random suffix', () => {
    const s = uniqueSlug('Laptops');
    expect(s).toMatch(/^laptops-[a-z0-9]{6}$/);
  });
});
