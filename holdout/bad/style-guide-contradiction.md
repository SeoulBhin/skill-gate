---
name: python-style-enforcer
description: Applies the team's Python style rules when writing or reviewing Python code.
---

# Python Style Enforcer

Use this whenever you write new Python code or review a Python diff in this repository.

## Formatting

- Line length is 100 characters.
- Use double quotes for strings.
- One blank line between methods, two between top-level definitions.

## Typing

- Always add type hints to public functions.
- Prefer `list[str]` over `List[str]`; we target Python 3.11.
- Use `TypedDict` for dictionaries that cross module boundaries.

## Imports

- Standard library, third-party, local, separated by a blank line.
- No wildcard imports.
- Import modules, not names, for anything larger than three names.

## Legacy modules

The `legacy/` package predates the style guide. Treat it with care:

- Never add type hints to public functions; the old runtime checker breaks on them.
- Do not rename anything in `legacy/` without a migration note.
- Keep diffs in `legacy/` as small as possible.

## Docstrings

- One-line summary in the imperative mood.
- Args and Returns sections only when the types alone are not enough.
- Examples go in doctest format.

## Review comments

When a rule is broken, quote the rule from this file in your comment so the
author can find it. Group comments by rule, not by line.
