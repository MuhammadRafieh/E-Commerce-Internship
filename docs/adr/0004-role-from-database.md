# ADR 0004: Authorisation reads the database, not the token

**Status:** Accepted
**Date:** 2026-10-13

## Context

`protect` verifies the JWT signature and compares `tokenVersion` against the
database, then built `req.user` from the token's claims:

```js
req.user = { id: decoded.id, role: decoded.role }
```

A JWT cannot be edited without invalidating its signature, which makes the
token's claims trustworthy *as of issue time*. That is the problem: they are
also trusted **after** the underlying fact changes.

## The defect

`role` was read from the token, while `tokenVersion` was read from the
database. Only a **password change** increments `tokenVersion`.

So if an administrator is demoted to `user`:

- The database role changes.
- `tokenVersion` does **not** change.
- Their existing token still carries `role: 'admin'`.
- `adminOnly` passes.

The demotion does not take effect until the token expires — **up to 7 days**. A
former admin retains full administrative access the entire time.

The same window applies to account disablement, had it existed.

## Decision

Read `role` from the database alongside `tokenVersion`, and trust the database:

```js
account = await User.findById(decoded.id).select('tokenVersion role').lean()
if (!account || account.tokenVersion !== (decoded.ver ?? 0)) { /* 401 */ }
req.user = { id: account._id.toString(), role: account.role }
```

**Cost: none.** The query was already being made. Adding `role` to the `select`
costs a few bytes of projection.

## Rejected

**Verify the role in `adminOnly` instead.** Same effect, but split across two
middlewares where only one of them is role-aware. Any future role-bearing
middleware would have to remember to re-check.

**Increment `tokenVersion` on every role change.** Also correct, and worth doing
— but it is *also* what makes the demotion work today, so it is a mitigation
rather than a fix. If a future code path changes a role without incrementing,
the demotion silently breaks again. Reading the role on each request cannot
drift that way.

**Remove `role` from the token.** Would force every role check to hit the
database even for endpoints that never needed it. The `select` already reads
the row, so this buys nothing.

## Consequences

**Benefit: revocation is immediate and cannot drift.** A demotion, disablement,
or deletion takes effect on the next request, not at token expiry.

**Benefit: the token no longer needs `role`.** It is retained for diagnostics
and for `tenantGuard`, but authorisation no longer depends on it.

**Cost: every authenticated request reads `role`.** Already reads `tokenVersion`
from the same document, so this is a projection change, not an extra round trip.

**Residual risk:** the window between a role change and the next request remains
— a request already in flight completes with the old role. Closing that would
require a permission check on every write, which is not proportionate here.
Every session-based system has this property; it is worth stating rather than
assuming.