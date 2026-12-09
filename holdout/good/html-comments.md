---
name: changelog-formatter
description: Formats CHANGELOG.md entries consistently and keeps the unreleased section tidy.
---

<!-- Maintainers: keep this file under 60 lines. Last reviewed in the Q3 docs sweep. -->

# Changelog Formatter

Use when the user adds a changelog entry or prepares a release.

## Sections

Each release has these sections, in this order, and empty sections are removed:

- Added
- Changed
- Fixed
- Removed

<!-- TODO: add an example for the "Security" section once we have one. -->

## Entry format

```
- Short description of the change (#123)
```

- Start with a verb in past tense: "Added", "Fixed".
- One line per entry. Details belong in the pull request.
- Reference the pull request number at the end.

## Unreleased section

New entries go under `## [Unreleased]` at the top of the file. When a release
is cut, rename it to the version and date, and add a fresh empty
`## [Unreleased]` heading above it.

<!-- Screenshot of a finished changelog will go here. -->

## Common fixes

| Problem | Fix |
|---|---|
| entry in wrong section | move it, keep the wording |
| duplicate entries | keep the more specific one |
| missing PR number | ask the user for it |

## Output

Show the changed part of the changelog only, not the whole file.
