'use strict';

const crypto = require('crypto');

/**
 * Attach a unique request id to every incoming request.
 * Re-uses X-Request-Id from upstream if present.
 */
function requestId(req, res, next) {
  const incoming = req.get('X-Request-Id');
  const id = incoming && /^[\w-]{6,64}$/.test(incoming) ? incoming : `req_${crypto.randomBytes(6).toString('hex')}`;
  req.requestId = id;
  res.setHeader('X-Request-Id', id);
  next();
}

module.exports = requestId;
