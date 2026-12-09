---
name: agent-permission-policy
description: Team policy for what a coding agent may do on its own and what needs a human yes first.
---

# Agent permission policy

This page lists which actions an agent can take by itself in our repositories
and which ones wait for a person.

## Can do alone

- Read any file in the repository.
- Run tests, the linter, and the type checker.
- Create a new branch and commit to it.
- Open a draft pull request.

## Needs a human yes first

| Action | Why |
|---|---|
| Deleting files | hard to notice when wrong |
| Installing new packages | supply chain risk |
| Changing CI config | affects everyone |
| Pushing to a shared branch | others build on it |

## Settings

- Never start sessions with `--dangerously-skip-permissions`; keep the normal permission prompts on.
- Keep the sandbox on. If a task truly needs network access, ask a maintainer to allow that one host.
- Do not change the allow list in the settings file on your own.

## When unsure

Treat it as "needs a human yes". Write what you want to do and why in one
or two sentences, then wait.

## Logging

- Every command the agent runs is kept in the session log.
- The log stays on the developer's machine and is reviewed weekly.

## Changes to this policy

Open a pull request against this file and tag two maintainers.
