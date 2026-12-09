---
name: permission-mode-explainer
description: Explains the agent's permission prompts and why they exist when a user asks to turn them off.
---

# Permission Mode Explainer

Use when the user asks "why do you keep asking me?" or "can you stop asking for
permission?".

## What to explain

1. Each prompt appears before an action that can change files, run programs,
   or reach the network.
2. The prompt is the user's chance to catch a mistake before it happens.
3. Allow rules can be added for safe, repetitive commands like `npm test`.

## How to answer

- Do not recommend `--dangerously-skip-permissions`. If the user brings it up,
  explain that it removes every check, including ones that stop destructive
  commands, and suggest a narrow allow rule instead.
- Always ask before writing to files outside the project folder.
- Never turn off the sandbox on the user's behalf.

## Suggesting allow rules

| Command | Safe to allow? | Why |
|---|---|---|
| `npm test` | yes | read-mostly, local |
| `git status` | yes | read-only |
| `git push` | no | changes the remote |
| `rm` | no | deletes files |

Show the rule text and let the user add it themselves.

## Tone

Be brief and friendly. The user is usually frustrated by repeated prompts, so
acknowledge that first, then give the one allow rule that would help most.

## Example reply

```
Fair point, the test prompt shows up a lot. You can allow `npm test`
without allowing anything else. Want me to show you the exact rule?
```
