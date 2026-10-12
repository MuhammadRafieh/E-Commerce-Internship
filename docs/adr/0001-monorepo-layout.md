# ADR 0001: Four-workspace monorepo layout

**Status:** Accepted
**Date:** 2026-10-13

## Context

The application has three genuinely different deployment targets: a browser SPA,
an Express API that runs both as a long-lived Node server in development and as
a Vercel serverless function in production, and a shared toolchain. They have
different dependency sets, different runtimes, and different build steps.

Options considered:

1. Single root `package.json` with all dependencies
2. Separate repositories per component
3. One repository, separate workspaces

## Decision

One repository with four install roots:

```
package.json          toolchain only — concurrently, build/test orchestration
api/                  serverless handler for Vercel  (api/index.js)
backend/              Express API — the real implementation
frontend/             React SPA
```

`api/index.js` is a thin wrapper that mounts the same routes `backend/server.js`
does. The API code is **not** duplicated; only the entry point is.

## Rejected

**Single root `package.json`.** React, Express, Stripe and the serverless
handler would share one dependency tree. A build-tooling dependency of the SPA
could not be updated without risking the API, and the serverless function would
drag in the whole SPA toolchain.

**Separate repositories.** The API and its serverless wrapper must not drift
apart — that is the entire failure mode `verify:deploy` exists to catch. Across
repositories that guarantee needs a cross-repo check on every commit, which is
slower and easier to bypass than a local script.

## Consequences

**Cost: duplicated dependencies.** `express`, `mongoose` and friends appear in
both `api/package.json` and `backend/package.json`. A version bump in one is not
automatically a bump in the other.

**Cost: route parity is not free.** Because the entry points are separate, they
*can* diverge. `npm run verify:deploy` asserts that every route mounted in
`server.js` is also mounted in `api/index.js`, and that the serverless bundle
imports cleanly. This has already caught real bugs — the AI assistant, admin
panel, coupons and uploads were each mounted only locally at one point.

**Benefit: independent deploys.** `frontend/` builds to static files with no
server. `api/` has a dependency tree of exactly what the function needs. A
frontend dependency cannot break the API, or the reverse.

**Benefit: CI stays honest.** One checkout, one version, one set of tests over
both entry points.