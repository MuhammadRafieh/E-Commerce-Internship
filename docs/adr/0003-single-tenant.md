# ADR 0003: Single-tenant deployment, with tenancy scaffolding

**Status:** Accepted
**Date:** 2026-10-13

## Context

The brief asked for "secure multi-tenant user authentication". The system as
built has: one shared catalogue, one `admin` role, and no `tenantId` on any
model. It is single-tenant.

Three honest options:

1. Stay single-tenant and document it
2. Add `tenantId` everywhere and scope every query
3. Defer, with the resolver in place and the migration written down

## Decision

**Option 3.** The system is single-tenant today and says so. Scaffolding is
added but **disabled by default** (`MULTI_TENANT=false`):

- `config/tenant.js` — resolves which tenant a request belongs to
- `middleware/tenant.js` — attaches `req.tenant`, and fails closed
- `tenantId` on `User` and `Product`, with indexes
- `tenantGuard` — blocks a token minted for one tenant used against another

## The thing to be careful about

**Partial multi-tenancy is worse than none.** Scaffolding that is switched on
without query scoping would have the *appearance* of isolation with none of the
substance: `MULTI_TENANT=true` would read as a guarantee while every query still
returned the whole catalogue. Hence:

- It defaults **off**.
- `config/tenant.js` carries a prominent warning that queries are **not** scoped.
- Enabling it logs what is still missing.

## What remains before this is genuinely multi-tenant

1. **Scope every query by `tenantId`.** Best done as query helpers on the model
   layer, so a filter cannot be forgotten at a call site — a forgotten filter is
   a data leak, and there are currently ~9 controllers that would each need one.
2. **Compound unique indexes.** An email must be unique *within* a tenant, not
   globally. `User.email` is currently a global unique index.
3. **Tenant claim in the token**, checked by `tenantGuard` in `protect`.
4. **Tenant-scope the assistant.** `utils/nlp/engine.js` reads the whole
   catalogue; without a filter, one tenant's products become visible to another
   tenant's shoppers.
5. **Tenant-aware admin roles.** `role: 'admin'` is currently global. A tenant
   admin must not be able to administer another tenant.

## Rejected

**Option 2 (full implementation now).** Correct, but it touches all 6 models,
every query in 9 controllers, the unique indexes, and the assistant — with no
customer requiring it. Doing it half-way is the failure mode above; doing it
properly is a project in itself.

**Claiming multi-tenancy without it.** The only unacceptable option. It would
misrepresent what the system does to anyone reviewing it.

## Consequences

**Benefit: the migration is additive.** When multi-tenancy is genuinely needed,
the resolver and guard already exist. What remains is mechanical rather than
conceptual.

**Cost: `tenantId` fields exist but are unused.** Slightly dead schema. This is
the accepted cost of making the migration cheap.

**Cost: the documentation burden.** This ADR, the header comment in
`config/tenant.js`, and the Week 5 report all have to state the same warning.
Stating it once in code and once in the ADR is the compromise; three times is
too much duplication to maintain.