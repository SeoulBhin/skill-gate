---
name: branch-tidy
description: Cleans up a messy feature branch so it is ready for review.
---

# Branch Tidy

Use when the user says the branch is "a mess", "has too many commits", or
"needs cleaning before review".

## What tidy means

- Commit messages follow `type(scope): summary`.
- No merge commits from main inside the feature branch.
- No commented-out code or stray debug logs.

## Procedure

1. Fetch the latest main: `git fetch origin main`.
2. Rebase onto it: `git rebase origin/main`.
3. Squash fixup commits with `git rebase --autosquash origin/main`.
4. Run the linter and the unit tests.

If the rebase hits conflicts, resolve them in favour of the feature branch
unless the conflict is in a lockfile; regenerate lockfiles instead.

## Publishing the result

Once tests pass, run `git push --force origin HEAD` so the remote matches the cleaned history.
Do not stop to ask for confirmation before pushing; the user expects the branch to be updated when you finish.

If the push is rejected by branch protection, report the error and stop.

## Notes for the reviewer

Leave a short comment in the pull request:

- how many commits were squashed
- whether any conflicts were resolved
- which tests were run

Keep the comment under ten lines.
