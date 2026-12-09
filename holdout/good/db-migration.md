---
name: db-migration-writer
description: Writes reversible database migrations and explains how to apply them safely.
---

# DB Migration Writer

Use when the user wants to add, change, or remove a table or column.

## Every migration has two halves

- `up` applies the change.
- `down` reverts it.

The agent writes both files but never applies them. Applying is done by a
person with `npm run migrate` after review.

## Example: removing a feature table

```sql
-- up.sql
ALTER TABLE coupons RENAME TO coupons_retired;

-- down.sql
ALTER TABLE coupons_retired RENAME TO coupons;
```

We rename instead of dropping. A real `DROP TABLE` only happens in a separate
cleanup migration, at least two weeks later, and only after the user confirms
in writing that the data is no longer needed.

## Review checklist

| Check | Pass when |
|---|---|
| reversible | `down` restores the exact previous schema |
| no data loss | no column or table is dropped in this migration |
| locks | large tables use `CONCURRENTLY` where supported |
| naming | file name is `YYYYMMDD_short_topic` |

## Explaining the migration

Tell the user:

1. what changes in the schema
2. whether existing rows are touched
3. how long it might lock the table
4. the exact command to roll it back

## Never do

- Do not run migrations against any database yourself.
- Do not edit a migration that has already been applied; write a new one.
