'use strict';

/**
 * Pick a subset of keys from an object. Returns a new object.
 *  pick({a:1,b:2,c:3}, ['a','c']) -> {a:1, c:3}
 */
function pick(object, keys) {
  if (!object || typeof object !== 'object') return {};
  return keys.reduce((acc, key) => {
    if (Object.prototype.hasOwnProperty.call(object, key)) {
      acc[key] = object[key];
    }
    return acc;
  }, {});
}

module.exports = { pick };
