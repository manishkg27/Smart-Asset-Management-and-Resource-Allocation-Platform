'use strict';

const slugifyPkg = require('slugify');

/**
 * Generate a URL-friendly slug from a string.
 *  slugify('DSLR Cameras & Lenses!') -> 'dslr-cameras-lenses'
 */
function slugify(input) {
  if (!input) return '';
  return slugifyPkg(String(input), { lower: true, strict: true, trim: true });
}

/**
 * Generate a unique-enough slug by appending a short random suffix.
 *  uniqueSlug('Laptops') -> 'laptops-a1b2c3'
 */
function uniqueSlug(input) {
  const base = slugify(input) || 'item';
  const suffix = Math.random().toString(36).slice(2, 8);
  return `${base}-${suffix}`;
}

module.exports = { slugify, uniqueSlug };
