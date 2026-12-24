# Contributing

Thanks for contributing. This document is the short version — the authoritative
rules are the ones CI enforces.

---

## Getting set up

```bash
npm run install:all
cp .env.example backend/.env      # then fill in DATABASE_URL and JWT_SECRET
npm run dev                        # backend :5000 + frontend :5173
```

PostgreSQL must be reachable. Everything else degrades gracefully; the
database does not. For local development without a Postgres server, set
`DATABASE_URL=pglite://./.pgdata` in `backend/.env` (persistent in-process
Postgres) and run `npm run seed --prefix backend` once. Production uses a Neon
connection string — see [`docs/NEON_SETUP.md`](docs/NEON_SETUP.md).

---

## Branching

| Branch | Purpose | Merges into |
| --- | --- | --- |
| `main` | Always releasable. Protected — no direct pushes. | — |
| `develop` | Integration branch for the current cycle | `main` |
| `feat/<area>-<summary>` | One feature or fix | `develop` |
| `fix/<area>-<summary>` | Bug fix | `develop` |
| `docs/<summary>` | Documentation only | `develop` |

`<area>` is one of `auth`, `ai`, `api`, `db`, `ui`, `deploy`.

```bash
git switch develop
git switch -c feat/auth-account-lockout
# ...
git push -u origin feat/auth/account-lockout
```

Open a pull request targeting `develop`. Never commit directly to `main`.

---

## Before you push

```bash
cd backend
npm test                # must be 0 failures
npm run test:ai         # every product still findable by name
npm run verify:deploy   # route parity between server.js and api/index.js

cd ../frontend
npm run build           # must complete cleanly
```

CI runs all four on every push and pull request. A red build blocks merge.

---

## Commit messages

Conventional Commits. The type drives release notes.

```
<type>(<area>): <subject>

<body — why, not what. What is already in the diff.>
```

| Type | Use for |
| --- | --- |
| `feat` | New capability |
| `fix` | Bug fix |
| `docs` | Documentation only |
| `test` | Tests only |
| `refactor` | Behaviour unchanged |
| `chore` | Dependencies, config, tooling |
| `security` | A vulnerability fix |

Subject in the imperative, under 72 characters, no trailing period.

```
fix(auth): read role from the database, not the token

A demoted admin kept admin access for up to 7 days because `protect`
trusted the role claim in the JWT. Only a password change incremented
tokenVersion, so demotion never invalidated the token.

The database was already queried for tokenVersion, so reading role costs
nothing extra.
```

---

## Code standards

- **ESM everywhere.** `"type": "module"` in both packages.
- **Node built-in test runner** (`node:test`), not Jest. The backend is ESM and
  Jest would need a transform layer.
- **No secrets in code.** Environment variables only. CI fails on key-shaped
  strings in tracked files.
- **Server-side validation on every input.** The client validating is UX, not
  security.
- **Comments explain *why*.** The code already says what. A comment restating
  the line below it is noise; a comment recording a non-obvious decision or a
  bug that was already fixed is worth a lot.

---

## Pull request checklist

- [ ] Branch is not `main`
- [ ] Tests pass locally (`npm test` in `backend`)
- [ ] `npm run build` completes
- [ ] New behaviour has a test that fails without the change
- [ ] Secrets are in `.env`, not in the source
- [ ] Documentation updated if behaviour or an API changed
- [ ] PR description says what changed and why

---

## Reporting a vulnerability

Do not open a public issue. Email the maintainer directly. `REVIEW.md` is
gitignored because it records working exploit details for vulnerabilities that
are not yet fixed.