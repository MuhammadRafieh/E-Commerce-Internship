import { ZodError } from 'zod'

/**
 * Zod-backed validation middleware.
 *
 * Replaces the previous `validate(schema)` helper, which called a
 * Joi-shaped `schema.validate()` and so could never be used with a Zod schema —
 * a mismatch that meant nothing in the codebase actually went through it.
 *
 * On success the **parsed** result replaces `req.body`, not just a pass/fail.
 * That matters: Zod applies coercions and defaults, so handlers read
 * `req.validated` and get typed, coerced, defaulted values. A handler that
 * accidentally reads `req.body` would get the raw input — which is why the
 * validated copy is a distinct property rather than an in-place mutation.
 *
 * `.strict()` schemas reject unknown keys, so a payload smuggling an unexpected
 * field is rejected with that field named, rather than silently ignored.
 */
export const validate = (schema) => (req, res, next) => {
  try {
    req.validated = schema.parse(req.body ?? {})
    next()
  } catch (err) {
    if (!(err instanceof ZodError)) return next(err)

    const issues = err.issues.map((i) => ({
      field: i.path.join('.') || '(root)',
      message: i.message,
    }))

    /* Log the key set, not the values — a rejected payload may contain a
       password or a card field. */
    console.warn(`[validate] ${req.method} ${req.originalUrl} -> ${issues.map((i) => i.field).join(', ')}`)

    return res.status(400).json({
      message: issues[0]?.message || 'Invalid request',
      errors: issues,
    })
  }
}

/**
 * Query-string validator.
 *
 * Kept separate from `validate` because query values arrive as strings and need
 * coercion before parsing — `?limit=abc` must fail loudly rather than becoming
 * NaN in a pagination loop.
 */
export const validateQuery = (schema) => (req, res, next) => {
  try {
    req.validatedQuery = schema.parse(req.query ?? {})
    next()
  } catch (err) {
    if (!(err instanceof ZodError)) return next(err)
    return res.status(400).json({
      message: err.issues[0]?.message || 'Invalid query',
      errors: err.issues.map((i) => ({ field: i.path.join('.'), message: i.message })),
    })
  }
}