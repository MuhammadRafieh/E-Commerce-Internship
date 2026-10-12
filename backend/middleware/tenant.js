import { resolveTenant, isEnabled, getConfig } from '../config/tenant.js'

/**
 * Attach `req.tenant` for the rest of the request.
 *
 * A no-op when multi-tenancy is disabled, so it can be mounted globally without
 * changing single-tenant behaviour.
 *
 * When enabled, a request that cannot be attributed to exactly one tenant is
 * rejected with 400. Defaulting to a fallback tenant instead would be the
 * dangerous choice: it would silently serve one tenant's data to another, and
 * the failure would be invisible.
 */
export const tenantResolver = (req, res, next) => {
  if (!isEnabled()) {
    req.tenant = getConfig().defaultTenant
    return next()
  }

  const { tenant, source, error } = resolveTenant(req)

  if (!tenant) {
    return res.status(400).json({
      message:
        error === 'invalid'
          ? 'Invalid tenant identifier'
          : 'Request is not associated with a tenant',
    })
  }

  req.tenant = tenant
  req.tenantSource = source
  next()
}

/**
 * Block a cross-tenant request.
 *
 * Once authentication exists, a token minted for tenant A must not be usable
 * against tenant B. Until query scoping exists this is the only place that can
 * catch it, and it is cheap — so it is included now rather than later.
 */
export const tenantGuard = (req, res, next) => {
  if (!isEnabled() || !req.user) return next()

  const userTenant = req.user.tenant
  /* No tenant on the token yet (accounts predating the field). Refusing here
     would lock those users out, so it passes and is logged. */
  if (!userTenant) {
    console.warn('[tenant] token carries no tenant claim; cannot verify scope')
    return next()
  }

  if (userTenant !== req.tenant) {
    return res.status(403).json({ message: 'Token does not belong to this tenant' })
  }

  next()
}