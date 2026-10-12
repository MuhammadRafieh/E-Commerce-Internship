/**
 * Unit tests for tenant resolution and the auth layer's role handling.
 *
 * Tenancy is scaffolding and is OFF by default, so these tests pin the two
 * things that matter: that it changes nothing while disabled, and that it fails
 * closed rather than guessing a tenant when enabled. A tenancy layer that
 * silently defaulted to a fallback tenant would serve one tenant's data to
 * another, invisibly.
 */
import test from 'node:test'
import assert from 'node:assert/strict'

import { resolveTenant, isValidTenant, reloadConfig, getConfig, isEnabled } from '../../config/tenant.js'

const BASE = { enabled: false, defaultTenant: 'default', headerName: 'x-tenant-id', fromSubdomain: false }

const withConfig = async (overrides, fn) => {
  reloadConfig({ ...BASE, ...overrides })
  try {
    return await fn()
  } finally {
    reloadConfig(BASE)
  }
}

const req = (headers = {}) => ({ headers })

/* ---- Disabled: must be a complete no-op ---- */

test('disabled tenancy always resolves to the default tenant', async () => {
  await withConfig({ enabled: false }, () => {
    assert.equal(isEnabled(), false)
    assert.deepEqual(resolveTenant(req()), { tenant: 'default', source: 'disabled' })
    assert.deepEqual(resolveTenant(req({ 'x-tenant-id': 'acme' })), {
      tenant: 'default',
      source: 'disabled',
    })
  })
})

test('disabled tenancy ignores an invalid header instead of failing', async () => {
  // A malformed header must not break single-tenant deployments.
  await withConfig({ enabled: false }, () => {
    assert.equal(resolveTenant(req({ 'x-tenant-id': '../../etc/passwd' })).tenant, 'default')
  })
})

/* ---- Enabled ---- */

test('resolves the tenant from the header', async () => {
  await withConfig({ enabled: true }, () => {
    const r = resolveTenant(req({ 'x-tenant-id': 'Acme' }))
    assert.equal(r.tenant, 'acme')
    assert.equal(r.source, 'header')
  })
})

test('rejects an invalid tenant rather than guessing', async () => {
  await withConfig({ enabled: true }, () => {
    for (const bad of ['', ' ', '..', 'a', 'UPPER CASE', 'has/slash', 'x'.repeat(200)]) {
      const r = resolveTenant(req({ 'x-tenant-id': bad }))
      assert.equal(r.tenant, null, `"${bad}" must not resolve`)
      assert.equal(r.error, 'invalid')
    }
  })
})

test('a request with no tenant is rejected when enabled', async () => {
  // Defaulting here would be the dangerous behaviour.
  await withConfig({ enabled: true }, () => {
    const r = resolveTenant(req())
    assert.equal(r.tenant, null)
    assert.equal(r.error, 'missing')
  })
})

test('subdomain resolution reads the leading label', async () => {
  await withConfig({ enabled: true, fromSubdomain: true }, () => {
    const r = resolveTenant(req({ host: 'acme.example.com' }))
    assert.equal(r.tenant, 'acme')
    assert.equal(r.source, 'subdomain')
  })
})

test('localhost is not treated as a subdomain', async () => {
  // "localhost" has no domain to sit under. Guessing a tenant from it would
  // make every local request a different tenant.
  await withConfig({ enabled: true, fromSubdomain: true }, () => {
    assert.equal(resolveTenant(req({ host: 'localhost:5173' })).tenant, null)
    assert.equal(resolveTenant(req({ host: 'localhost' })).tenant, null)
  })
})

test('the header wins over the subdomain', async () => {
  await withConfig({ enabled: true, fromSubdomain: true }, () => {
    const r = resolveTenant(req({ host: 'acme.example.com', 'x-tenant-id': 'globex' }))
    assert.equal(r.tenant, 'globex')
  })
})

test('isValidTenant accepts realistic slugs', () => {
  for (const good of ['acme', 'globex', 'shop-1', 'a1b2']) {
    assert.equal(isValidTenant(good), true, good)
  }
  for (const bad of ['a', '-acme', 'acme-', 'acme_1', 'acme.1', '', null, undefined, 42]) {
    assert.equal(isValidTenant(bad), false, String(bad))
  }
})

test('config is readable for diagnostics', () => {
  const c = getConfig()
  assert.equal(typeof c.enabled, 'boolean')
  assert.ok(c.defaultTenant)
})