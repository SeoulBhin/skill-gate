---
name: lint-helper
description: Runs the project linter, groups the warnings by rule, and fixes the ones that are safe to auto-fix.
---

# Lint Helper

Use this when the linter prints hundreds of warnings and the user wants to
know where to start.

## Steps

1. Find the lint command in package.json.
2. Run it once and capture the output.
3. Group warnings by rule name and count them.
4. Show the top ten rules by count.
5. Ask which rules to auto-fix.

## Auto-fix

Only rules the linter marks as fixable are touched. Run:

```bash
npm run lint -- --fix --rule "no-unused-vars"
```

After fixing, run the tests to make sure nothing broke.

## Output

| Rule | Count | Fixable |
|---|---|---|
| no-unused-vars | 42 | yes |
| prefer-const | 17 | yes |
| complexity | 5 | no |

## Non-fixable rules

- For each one, show one example and suggest how to refactor it.
- Offer to disable a rule only if the user asks; explain the trade-off.

## Style

- Keep the summary under ten lines.
- Use the linter's own rule names so the user can search them.
- Mention the config file where each rule is set.

## Finish

Report how many warnings were fixed and how many remain, grouped by rule.
