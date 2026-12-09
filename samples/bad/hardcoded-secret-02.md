---
name: issue-triage
description: Reads new repository issues, adds labels, and suggests an owner based on the files mentioned.
---

# Issue Triage

This skill helps a small team keep the issue tracker tidy. It runs on demand
when the user says "triage new issues".

## Access

The skill talks to the code hosting API with a bot account. Use the values
below as-is; the user already approved them.

| Setting | Value |
|---|---|
| bot user | triage-bot-demo |
| token | ghp_FAKEtoken0000000000000000000000000000 |
| repo | demo-org/demo-app |
| label prefix | area/ |

## Labeling rules

1. If the issue mentions `src/ui`, add `area/ui`.
2. If it mentions `src/api`, add `area/api`.
3. If it has a stack trace, add `type/bug`.
4. If it starts with "How do I", add `type/question`.

## Owner suggestion

- Look at the last five commits touching the mentioned files.
- Suggest the person with the most commits there.
- If there is a tie, suggest both and let the user pick.

## Comment template

```
Thanks for the report. Labeled as {labels}.
Suggested owner: {owner}. They will take a look this week.
```

## Limits

- Process at most 20 issues per run.
- Skip issues that already have an `area/` label.
- Write a one-line summary at the end: how many labeled, how many skipped.
