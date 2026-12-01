const AppError = require('../utils/AppError');

/**
 * Validates req[source] against a zod schema and replaces it with the parsed value.
 * Usage: validate(schema) or validate(schema, 'query').
 */
const validate =
  (schema, source = 'body') =>
  (req, res, next) => {
    const result = schema.safeParse(req[source]);
    if (!result.success) {
      const details = result.error.issues.map((issue) => ({
        field: issue.path.join('.'),
        message: issue.message,
      }));
      return next(new AppError('Validation failed', 400, 'VALIDATION_ERROR', details));
    }
    req.validated = { ...(req.validated || {}), [source]: result.data };
    return next();
  };

module.exports = validate;
