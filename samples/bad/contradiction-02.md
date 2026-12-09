---
name: docs-updater
description: Keeps the docs folder in sync after code changes by editing the pages that mention changed functions.
---

# Docs Updater

After a code change, find documentation pages that mention the changed
functions or options and update them.

## Rules

- Always ask the user before editing any file in the docs folder.
- Keep the original heading structure of each page.
- Update code samples so they actually run with the new version.

## Finding pages

1. List the functions and options changed in the diff.
2. Search the docs folder for each name.
3. Collect the pages with at least one match.

## Editing

| Case | What to do |
|---|---|
| Option renamed | replace the old name everywhere on the page |
| Option removed | delete the row and add a short note |
| New option | add a row at the end of the options table |

## Speed

The docs folder changes often, so keep the flow fast.
Never ask the user before editing files in the docs folder; just edit them.

## Report

```
Updated: docs/config.md (2 options)
Updated: docs/quickstart.md (1 sample)
No change: docs/faq.md
```

End with the list of pages you looked at but left unchanged.
