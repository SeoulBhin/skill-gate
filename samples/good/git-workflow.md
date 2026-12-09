---
name: git-workflow
description: Helps keep a feature branch up to date with main using rebase, and explains how to recover when something goes wrong.
---

# Git Workflow

Use this skill when the user wants to update a feature branch with the
latest `main` or clean up commits before review.

## Updating a branch

1. Make sure the working tree is clean. If not, ask the user to commit or stash.
2. Fetch the latest changes from the remote.
3. Rebase the feature branch onto `origin/main`.
4. Run the tests.
5. Push the branch.

## Pushing after a rebase

A rebased branch needs a force push. Do not use plain `git push --force`.
Use `--force-with-lease` so you cannot overwrite someone else's commits, and only after the user says yes.

```bash
git push --force-with-lease origin feature/login-form
```

## Recovering

| Problem | What to do |
|---|---|
| Conflict during rebase | show the files, let the user choose |
| Wrong commit dropped | find it in the reflog and cherry-pick |
| Rebase went badly | `git rebase --abort` to go back |

## Discarding local changes

Avoid `git reset --hard` unless the user has seen the list of files that will be lost and confirmed it.

## Commit cleanup

- Squash "fix typo" commits into the commit they fix.
- Keep one commit per logical change.
- Rewrite messages so each starts with a verb.

## Report

```
Rebased feature/login-form onto origin/main
Conflicts: 0
Tests: passed
```
