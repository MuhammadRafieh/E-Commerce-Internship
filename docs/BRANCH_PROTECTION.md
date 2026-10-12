# Branch Protection Checklist

Branch protection **cannot be configured from the command line.** It lives in
GitHub's settings, not in the repository, so this file is a manual checklist to
work through once and then verify.

**Status: ⚠️ NOT YET VERIFIED.** Nothing in this repository can confirm whether
these settings are enabled — a clone has no access to them, and the GitHub API
would need admin credentials.

---

## Where to configure

Repository → **Settings** → **Branches** → **Add rule** (or **Manage** on the
existing `main` rule) → Branch name pattern: `main`

---

## Rule for `main`

| # | Setting | Value | Why |
| --- | --- | --- | --- |
| 1 | Require a pull request before merging | ✅ on | No unreviewed change can reach the default branch |
| 2 | Require approvals | ✅ on, **1** approval | One reviewer. More than one has nobody to approve it |
| 3 | Dismiss stale approvals | ✅ on | An approval from three weeks ago should not count |
| 4 | Require review from Code Owners | ✅ on | Makes `.github/CODEOWNERS` actually enforce something |
| 5 | Require conversation resolution | ✅ on | No merging with unresolved threads |
| 6 | Require branches to be up to date | ✅ on | Forces a rebase, so CI runs against the actual merge result |
| 7 | Do not allow bypassing the above settings | ✅ on | Otherwise a maintainer can push straight to `main` |
| 8 | Require status checks to pass | ✅ on — see below | The real gate |
| 9 | Require linear history | ✅ on | No merge commits; the history stays readable |
| 10 | Block force pushes | ✅ on | Prevents rewriting published history |
| 11 | Allow deletions | ❌ off | Deleting the default branch is almost never intended |

### Required status checks

Set as *strict* (branches must be up to date), from the jobs in
`.github/workflows/ci.yml`:

- `Verify deployment surface`
- `Verify AI assistant coverage`
- `Unit and integration tests`
- `Build frontend`
- `Fail if a secret is committed`

If these names do not appear in the dropdown, CI has not run on `main` yet —
push a commit and return.

---

## Rule for `develop`

| # | Setting | Value |
| --- | --- | --- |
| 1 | Require a pull request before merging | ✅ on |
| 2 | Require approvals | ✅ on, 1 approval |
| 3 | Require status checks to pass | ✅ on, all five |
| 4 | Do not allow bypassing | ✅ on |
| 5 | Block force pushes | ✅ on |
| 6 | Allow deletions | ❌ off |

`develop` should be **no less strict than `main`.** A branch protected less
strictly than the one it flows into becomes the way around the stricter one.

---

## Verify after configuring

```bash
# These should FAIL — proving the rules are live.
git push origin main                                  # direct push is rejected
git push --force origin main                          # force push is rejected
git branch -D main                                    # deletion is refused locally too
```

Then confirm the checks are genuinely blocking: open a PR with a deliberately
failing test and confirm the merge button is disabled rather than merely warned
about.

---

## Why this is written down

Branch protection is server-side state that leaves no trace in the repository.
The only evidence it exists is a rejected push. That makes it easy to believe it
is configured when it is not — and an unprotected `main` means the security
scanning already in CI is advisory rather than enforced, which is the whole
point of having it.