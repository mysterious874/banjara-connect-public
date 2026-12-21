# Supabase migration source drift

Audit date: 2026-12-21  
Project: `wcviqgxrpsgywpxrymxi`

## Observed state

- Remote `supabase_migrations.schema_migrations`: **60 applied versions**.
- Current production branch `feat/connect-ui-redesign`: **29 migration files**.
- **38 remote version prefixes** have no exact matching migration filename in that branch.
- Some may be historical timestamp/name mismatches. For example, the repository contains `20261006124849_make_story_media_private_and_signed.sql`, while the remote history includes `20261006124903`. Do not assume they are separate schema changes without comparing their SQL and effects.

## Missing remote version prefixes

```text
20261005073432
20261005073457
20261005073514
20261005224636
20261005225305
20261006114313
20261006114751
20261006120415
20261006120624
20261006120635
20261006121034
20261006121155
20261006121436
20261006121541
20261006121738
20261006121915
20261006121928
20261006122005
20261006122015
20261006122045
20261006122059
20261006122221
20261006122556
20261006122620
20261006123147
20261006123209
20261006123259
20261007124324
20261007125525
20261007171820
20261008062259
20261011114126
20261011114143
20261102050648
20261103161544
20261103161600
20261103161746
20261220070652
```

## Safe handling

- No database reset, migration replay, table/policy deletion, or schema change was performed during this audit.
- Do not create empty placeholder migration files or copy files into `supabase/migrations/` solely to make version counts match.
- Do not run `supabase db reset` or `supabase db push` until every version has been mapped to its exact SQL and the current local schema has been reconciled with production.
- Recover historical SQL from its original reviewed branch/commit where possible. For unrecoverable versions, create a controlled schema baseline in a separate environment and review it before adopting it.
- The newly synchronized Edge Function source and `supabase/config.toml` do not change the remote database or deployed functions.
