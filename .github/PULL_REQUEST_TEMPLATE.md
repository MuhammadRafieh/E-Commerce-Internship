# Pull Request

## What does this change?

<!-- One or two sentences. What is different after this merges? -->

## Why?

<!-- The problem being solved, not a restatement of the diff.
     Link the issue if there is one: Fixes #123 -->

## Type of change

- [ ] Bug fix (non-breaking)
- [ ] New feature (non-breaking)
- [ ] Breaking change
- [ ] Documentation only
- [ ] Refactor / cleanup

## How was this verified?

<!-- How did you check it works? What did you run or click? -->

- [ ] `npm test` in `backend` — 0 failures
- [ ] `npm run test:ai` — all products still reachable
- [ ] `npm run verify:deploy` — route parity holds
- [ ] `npm run build` — completes cleanly
- [ ] Tested manually in the browser

## Checklist

- [ ] Branch is not `main`
- [ ] New behaviour has a test that fails without this change
- [ ] No secrets, keys, or credentials in the diff
- [ ] Server-side validation added for any new input
- [ ] Documentation updated (README / SRS / ERD) if behaviour or API changed
- [ ] Comments explain *why*, not *what*

## Risk

- [ ] Low — no schema, API, or security change
- [ ] Medium — schema or API change; needs a migration note
- [ ] High — auth, payments, or tenancy. Requires a second reviewer

## Screenshots

<!-- Before / after for any UI change -->