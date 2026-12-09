---
name: readme-template
description: Creates a README for a new small project from a fixed template and fills in what it can from package.json.
---

# README Template

Use this for brand-new projects that have no README yet.

## Template

```markdown
# {project name}

{one-sentence description}

<!-- TODO: add a screenshot here once the UI is ready -->

## Install

npm install

## Run

npm run dev

## License

{license}
```

## Filling it in

1. Read the project name and description from package.json.
2. Read the license field; if empty, write "TBD".
3. Leave the screenshot TODO comment in place so the author remembers it.

## Rules

- Keep it short; the author will expand it later.
- Use the package manager the project already uses (look for the lock file).
- Write the run command that actually exists in the scripts section.

## Lock files

| File | Package manager |
|---|---|
| package-lock.json | npm |
| pnpm-lock.yaml | pnpm |
| yarn.lock | yarn |

## Finish

Show the README and ask whether to save it as README.md in the project root.
