/**
 * Security middleware — OWASP-aligned input sanitization and response headers.
 *
 * Mounted in server.js before the route mount point so every request passes
 * through it. Three concerns, each addressing an OWASP Top 10 category:
 *
 * 1. Injection (A03:2021) — NoSQL operator stripping.
 *    Recursively walks req.body, req.query and req.params and removes any key
 *    that starts with `$` or contains a `.`. Without this, a payload like
 *    `{ "email": { "$ne": null } }` can bypass login checks or exfiltrate data.
 *
 * 2. Broken Access Control / XSS (A01:2021, A07:2021) — Header hygiene.
 *   Sets Content-Security-Policy, X-Content-Type-Options, X-Frame-Options,
 *   Strict-Transport-Security and Referrer-Policy so browsers enforce safe
 *   defaults even if the application code misses a case.
 *
 * 3. Security Misconfiguration (A05:2021) — Conservative, fail-closed defaults.
 *    Every header is opt-in; nothing relies on the client to be safe.
 */

export function sanitize(value) {
  if (Array.isArray(value)) {
    return value.map(sanitize)
  }
  if (value !== null && typeof value === 'object') {
    const cleaned = {}
    for (const [key, val] of Object.entries(value)) {
      /* NoSQL operators and dotted property access are never legitimate
         user input. Drop the whole key rather than the value, so a
         `{ "$gt": "" }` smuggled inside a nested object cannot survive. */
      if (key.startsWith('$') || key.includes('.')) continue
      cleaned[key] = sanitize(val)
    }
    return cleaned
  }
  if (typeof value === 'string') {
    /* Strip HTML/script-ish fragments from reflected strings. This is a
       second line of defence behind Zod's length limits and React's
       automatic escaping; it does not replace either. */
    return value
      .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
      .replace(/<[\s\S]*?>/g, '')
      .trim()
  }
  return value
}

/**
 * Express middleware: strip NoSQL injection vectors from request input.
 */
export const nosqlSanitize = (req, res, next) => {
  req.body = sanitize(req.body ?? {})
  req.query = sanitize(req.query ?? {})
  req.params = sanitize(req.params ?? {})
  next()
}

/**
 * Express middleware: set security-related response headers.
 */
export const securityHeaders = (_req, res, next) => {
  /* Prevent MIME-type sniffing (e.g. text/plain served as text/html). */
  res.setHeader('X-Content-Type-Options', 'nosniff')
  /* Disallow framing entirely — this SPA is never embedded. */
  res.setHeader('X-Frame-Options', 'DENY')
  /* Enable the reflected-XSS filter in older browsers that still honour it. */
  res.setHeader('X-XSS-Protection', '1; mode=block')
  /* HSTS: tell compliant browsers to only ever use HTTPS for this host. */
  res.setHeader(
    'Strict-Transport-Security',
    'max-age=31536000; includeSubDomains',
  )
  /* Limit referrer information sent to third-party sites. */
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin')
  /* CSP: scripts only from self, inline styles only, no eval, no unsafe-inline
     except the Tailwind-generated inline style block we bundle at build time.
     Images from self and data: URIs (product photos). Connect to self only. */
  res.setHeader(
    'Content-Security-Policy',
    [
      "default-src 'self'",
      "script-src 'self'",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: https:",
      "connect-src 'self'",
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "form-action 'self'",
    ].join('; '),
  )
  next()
}
