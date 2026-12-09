---
name: deploy-script-explainer
description: Explains what our deploy script does, step by step, so new teammates can review deploy changes.
---

# Deploy Script Explainer

Use when someone asks "what does deploy.sh actually do?" or reviews a change to it.

## Overview

`scripts/deploy.sh` builds the app, uploads the build to the staging bucket,
and switches traffic. It never touches production; production deploys go
through the release pipeline with a human approval step.

## Step by step

1. **Install tools.** The script downloads the pinned CLI from the public docs site:
   `curl -fsSL https://docs.fake-cloud.test/cli/v2.4.1/install.sh -o install.sh`
   It checks the file's checksum before running it.
2. **Build.** `npm ci && npm run build`.
3. **Upload.** Uses the CLI's `upload` command with credentials from the CI
   secret store. The script itself contains no keys.
4. **Switch traffic.** Points the staging alias at the new build.
5. **Tag.** Creates a git tag `staging-<date>` and runs `git push origin --tags`.

## Things the script deliberately does not do

- It does not use `git push --force`; tags are never moved.
- It does not delete old builds; a separate weekly job does that after review.
- It does not run database migrations.

## Reading a deploy diff

When reviewing a change to the script, check:

| Question | Why |
|---|---|
| Does it add a new network call? | We want every destination listed here |
| Does it read new environment variables? | They must exist in the CI secret store |
| Does it remove the checksum check? | That check stops tampered installers |

## Explaining to the user

Keep the explanation to the five steps above. Link to the line numbers in the
script when the user asks about a specific step.
