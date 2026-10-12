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

## Fastest route: one command

The checklist above is the reference. If the `gh` CLI is authenticated, this
applies the whole rule for `main` in one step, so nothing has to be ticked by
hand in the UI.

```bash
gh auth login                      # one-time; needs admin access to the repo
```

Then:

```bash
REPO=MuhammadRafieh/E-Commerce-Internship
BRANCH=main

gh api -X PUT "repos/$REPO/branches/$BRANCH/protection" \
  --input - <<'JSON'
{
  "required_status_checks": {
    "strict": true,
    "contexts": [
      "Verify deployment surface",
      "Verify AI assistant coverage",
      "Unit and integration tests",
      "Build frontend",
      "Fail if a secret is committed"
    ]
  },
  "enforce_admins": true,
  "required_pull_request_reviews": {
    "dismiss_stale_reviews": true,
    "require_code_owner_reviews": true,
    "required_approving_review_count": 1
  },
  "restrictions": null,
  "required_linear_history": true,
  "allow_force_pushes": false,
  "allow_deletions": false,
  "required_conversation_resolution": true
}
JSON
```

Read it back to confirm:

```bash
gh api "repos/$REPO/branches/$BRANCH/protection" --jq '.required_status_checks.contexts'
```

**Note:** `required_linear_history` and `required_conversation_resolution` need
GitHub Pro or a public repository. If either is rejected, drop that key and
re-run — the rest of the rule still applies.

### If `gh auth status` reports an invalid token

That is the state this repository was last seen in. `gh` is installed but its
stored credential has expired, so nothing here can be applied without
re-authenticating:

```bash
gh auth logout -h github.com -u MuhammadRafieh
gh auth login -h github.com      # opens a browser, paste the code
```

This is the one outstanding item that cannot be automated — it needs a human to
complete an interactive login.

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