/**
 * Tenant resolution.
 *
 * ── Status: scaffolding, not isolation ─────────────────────────────────────
 * This resolves *which tenant a request belongs to* and makes it available as
 * `req.tenant`. It does **not** yet scope database queries to that tenant, and
 * the `tenantId` fields on the models are not yet read by any query.
 *
 * It is therefore OFF by default (`MULTI_TENANT=false`). Turning it on without
 * also scoping the queries would give the appearance of multi-tenancy with none
 * of the isolation — the worst possible outcome, because a reviewer would read
 * `MULTI_TENANT=true` as a guarantee. Anyone enabling it must read this first.
 *
 * What remains before it is genuinely multi-tenant:
 *   1. Every query gains a `tenantId` filter — best done with query helpers on
 *      the model layer, so a filter cannot be forgotten at a call site.
 *   2. A compound unique index per tenant (an email must be unique *within* a
 *      tenant, not globally).
 *   3. `protect` checks the token's tenant matches the request's tenant.
 *   4. The assistant's catalogue reads must be tenant-scoped, or one tenant's
 *      products become visible to another's shoppers.
 *
 * ── Why a switch and not a rebuild ─────────────────────────────────────────
 * The system is currently single-tenant: one catalogue, one `admin` role, no
 * tenant column. That is a legitimate choice for a single-store deployment.
 * Scaffolding the resolver now means the migration later is additive rather
 * than a rewrite of every query.
 */

/** Resolved from the environment once, like the rest of config. */
const config = {
  enabled: process.env.MULTI_TENANT === 'true',
  /* Single tenant used when multi-tenancy is off. */
  defaultTenant: process.env.DEFAULT_TENANT || 'default',
  headerName: (process.env.TENANT_HEADER || 'x-tenant-id').toLowerCase(),
  /* Subdomain form: acme.example.com -> acme */
  fromSubdomain: process.env.TENANT_FROM_SUBDOMAIN === 'true',
  allowCreate: process.env.TENANT_ALLOW_CREATE === 'true',
}

export const reloadConfig = (overrides = {}) => {
  Object.assign(config, overrides)
  return { ...config }
}

export const getConfig = () => ({ ...config })

export const isEnabled = () => config.enabled

const TENANT_PATTERN = /^[a-z0-9][a-z0-9-]{1,62}[a-z0-9]$/

/**
 * A tenant slug is a hostname label, so it is restricted to what a DNS label
 * can contain. The bound matters: an unvalidated value is written into query
 * filters, and while MongoDB is not SQL-injectable through a string field, an
 * unbounded value is still an unbounded document.
 */
export const isValidTenant = (value) =>
  typeof value === 'string' && TENANT_PATTERN.test(value)

/**
 * Work out the tenant for a request.
 *
 * Header is checked before subdomain: an explicit header is what local
 * development and API clients use, and it should not be silently overridden by
 * whatever host happened to route the request.
 *
 * @returns {{tenant: string, source: string}}
 */
export const resolveTenant = (req = {}) => {
  if (!config.enabled) {
    return { tenant: config.defaultTenant, source: 'disabled' }
  }

  const fromHeader = req.headers?.[config.headerName]
  if (fromHeader !== undefined) {
    const value = String(fromHeader).trim().toLowerCase()
    if (!isValidTenant(value)) {
      return { tenant: null, source: 'header', error: 'invalid' }
    }
    return { tenant: value, source: 'header' }
  }

  if (config.fromSubdomain) {
    const host = String(req.headers?.host || '').split(':')[0]
    const parts = host.split('.')
    /* Only treat a leading label as a tenant when there is a domain to sit
       under. "localhost" has no subdomain, and guessing one there would make
       every local request a different tenant. */
    if (parts.length >= 3) {
      const candidate = parts[0].toLowerCase()
      if (isValidTenant(candidate)) return { tenant: candidate, source: 'subdomain' }
    }
  }

  return { tenant: null, source: 'none', error: 'missing' }
}