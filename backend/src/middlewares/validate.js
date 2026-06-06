'use strict';

const ApiError = require('../utils/ApiError');

/**
 * Generic zod validator wrapper.
 * Pass a zod schema of shape { body?, query?, params? }.
 *  router.post('/x', validate(mySchema), handler)
 */
function validate(schema) {
  return (req, _res, next) => {
    const result = schema.safeParse({
      body: req.body,
      query: req.query,
      params: req.params,
    });

    if (!result.success) {
      const flat = result.error.flatten();
      const fields = [];
      for (const [section, sectionErrors] of Object.entries(flat.fieldErrors)) {
        if (!sectionErrors) continue;
        for (const [field, messages] of Object.entries(sectionErrors)) {
          if (!messages || !messages.length) continue;
          fields.push({ field: `${section}.${field}`, message: messages[0] });
        }
      }
      return next(ApiError.validation(fields));
    }

    // Re-assign parsed (and possibly coerced / transformed / defaulted) values
    if (result.data.body !== undefined) req.body = result.data.body;
    if (result.data.query !== undefined) req.validatedQuery = result.data.query;
    if (result.data.params !== undefined) req.params = result.data.params;

    next();
  };
}

module.exports = validate;
