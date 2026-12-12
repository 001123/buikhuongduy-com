---
title: "What's new in PostgreSQL 19? Key changes for developers and ops"
seoTitle: "What's new in PostgreSQL 19? REPACK, WAIT FOR LSN & more"
description: "A summary of PostgreSQL 19: REPACK (CONCURRENTLY) to remove table bloat online, WAIT FOR LSN for read-your-writes on standbys, INSERT ... ON CONFLICT DO SELECT, COPY JSON output, IGNORE NULLS in window functions, pg_plan_advice/pg_stash_advice, restart-free logical replication, performance gains and default changes."
pubDate: 2026-12-13T00:25:00+07:00
category: devops
tags: [postgresql, database, sql, release]
---

:::tldr
- **PostgreSQL 19** shipped on November 19, 2026.
- **`REPACK (CONCURRENTLY)`** reclaims table bloat and reorders rows by an index without blocking reads or writes, replacing `VACUUM FULL` and `CLUSTER`.
- **`INSERT ... ON CONFLICT DO SELECT`** handles the "get or create" pattern in a single SQL statement.
- **`WAIT FOR LSN`** lets a session on a standby wait until WAL replay catches up to a recent primary write (read-your-writes).
- **`pg_plan_advice`** and **`pg_stash_advice`** let you stabilize query plans by `query_id` without changing application code.
- Enabling **logical replication** no longer needs a restart when `wal_level = replica`, sequences can be replicated (`FOR ALL SEQUENCES`), and `FOR ALL TABLES` gains an `EXCEPT` clause.
- `COPY ... TO` can output JSON (`FORMAT json`, `FORCE_ARRAY`), five window functions support `IGNORE NULLS`, and `random()` supports `date` and `timestamp` ranges.
- Bulk inserts with foreign keys tested nearly 2x faster, Async I/O workers scale automatically (`io_min_workers`, `io_max_workers`), and the planner adds `NOT IN` anti-join conversion plus eager aggregation before joins.
- Important default changes: **`jit`** is now off by default, TOAST defaults to **`lz4`**, MD5 logins emit warnings, RADIUS support is removed, and server-side TLS SNI is added via `pg_hosts.conf`.
:::

On November 19, 2026, the PostgreSQL Global Development Group announced [PostgreSQL 19](https://www.postgresql.org/about/news/postgresql-19-released-3449/). This release goes straight after pain points that show up on almost every real Postgres deployment: cleaning up table bloat without downtime, stale reads on standbys right after a write, sudden query plan regressions, and awkward "get or create" queries.

I went through the release announcement and the official PostgreSQL 19 documentation to pull out what matters most day to day. The first half covers SQL and application features; the second half covers replication, operations, performance, and default changes to check before upgrading.

## `INSERT ... ON CONFLICT DO SELECT`: get-or-create in one round trip

This is the feature application developers are likely to reach for first. Before PostgreSQL 19, `ON CONFLICT DO NOTHING RETURNING *` returned zero rows whenever a conflict happened.

That left two awkward workarounds: run a follow-up `SELECT` (an extra network round trip plus race conditions), or write a dummy `ON CONFLICT (...) DO UPDATE SET col = EXCLUDED.col RETURNING *`. The dummy update writes WAL, creates dead tuples, and fires `UPDATE` triggers even though nothing changed.

PostgreSQL 19 adds `DO SELECT`:

```sql
-- Insert a new tag, or return the existing row on conflict
INSERT INTO tags (slug, label)
VALUES ('postgresql', 'PostgreSQL')
ON CONFLICT (slug) DO SELECT
RETURNING *;
```

If you need to lock the existing row for further work inside the same transaction, add `FOR UPDATE` (or `NO KEY UPDATE`, `SHARE`, `KEY SHARE`):

```sql
INSERT INTO wallets (user_id, balance)
VALUES (42, 0)
ON CONFLICT (user_id) DO SELECT FOR UPDATE
RETURNING id, balance;
```

You can also attach a `WHERE` clause (for example, `ON CONFLICT (id) DO SELECT WHERE d.name != EXCLUDED.name`), matching how `DO UPDATE` filters rows.

## SQL quality-of-life additions: JSON `COPY`, `IGNORE NULLS`, date `random()`

PostgreSQL 19 ships several smaller SQL additions that simplify exports, analytics, and test data generation.

**`COPY ... TO` supports `FORMAT json`.** Previously, exporting rows as JSON meant wrapping queries in `row_to_json()` or piping through external scripts. `COPY TO` now outputs one JSON object per line by default, or wraps the whole output in a single JSON array when `FORCE_ARRAY` is enabled:

```sql
-- Export query results as a single valid JSON array
COPY (SELECT id, email FROM users WHERE active)
TO STDOUT (FORMAT json, FORCE_ARRAY);
```

Two details from the docs: `FORMAT json` is only supported for `COPY TO` (export), and both SQL `NULL` and a JSON literal `null` inside a `json`/`jsonb` column serialize as `null`, so the output cannot tell them apart.

**Window functions gain `IGNORE NULLS`.** `lead()`, `lag()`, `first_value()`, `last_value()`, and `nth_value()` now accept `IGNORE NULLS` or `RESPECT NULLS` (the default). Carrying forward the last non-null value becomes straightforward:

```sql
SELECT
  recorded_at,
  last_value(price) IGNORE NULLS OVER (
    PARTITION BY sku
    ORDER BY recorded_at
  ) AS latest_price
FROM price_ticks;
```

The **SQL/JSON path language** also adds string methods (`lower()`, `upper()`, `replace()`, `split_part()`, `btrim()`), and **`random(min, max)`** now generates random `date`, `timestamp`, and `timestamptz` values within a range.

## `WAIT FOR LSN`: read-your-writes consistency on standbys

Any app that sends writes to the primary and reads to an async replica runs into the same bug: a user saves a form, the next page load hits a standby that is a few dozen milliseconds behind, and their own change seems to have vanished.

PostgreSQL 19 adds the `WAIT FOR LSN` command directly in core to support read-your-writes consistency:

```mermaid
sequenceDiagram
  participant App
  participant Primary
  participant Standby
  App->>Primary: UPDATE / INSERT and COMMIT
  App->>Primary: SELECT pg_current_wal_insert_lsn()
  Primary-->>App: LSN 0/0306EE20
  App->>Standby: WAIT FOR LSN '0/0306EE20' WITH (TIMEOUT '100ms', NO_THROW)
  Standby-->>App: status = success
  App->>Standby: SELECT fresh data
```

Following the official PostgreSQL 19 docs:

```sql
-- On primary (after the write transaction commits)
UPDATE orders SET status = 'paid' WHERE id = 1001;
SELECT pg_current_wal_insert_lsn();
-- Example output: 0/0306EE20

-- On standby: wait until that LSN is replayed, then read
WAIT FOR LSN '0/0306EE20' WITH (TIMEOUT '100ms', NO_THROW);
SELECT status FROM orders WHERE id = 1001;
```

The default mode is `standby_replay`. You can also pick `standby_write`, `standby_flush`, or `primary_flush` via `MODE`. With `NO_THROW`, the command returns a status (`success`, `timeout`, or `not in recovery`) instead of raising an error, so your app can retry or fall back to the primary cleanly.

Two rules to keep in mind when wiring this into an app or pooler: `WAIT` must run as a top-level command (not inside a function, procedure, or `DO` block), and it must run outside a transaction or as the first statement of a transaction before any snapshot or lock is held.

## `REPACK (CONCURRENTLY)`: online bloat removal in core

Tables with heavy `UPDATE` and `DELETE` traffic build up dead space ("bloat"), wasting disk and slowing scans down.

Historically, `VACUUM FULL` and `CLUSTER` handled this, but both held an `ACCESS EXCLUSIVE` lock for the entire rewrite. On production systems, teams had to reach for external tools like `pg_repack`.

PostgreSQL 19 introduces **`REPACK`** in core, replacing `VACUUM FULL` and `CLUSTER` (both stay around for compatibility). With `CONCURRENTLY`, reads and writes continue normally during the rewrite:

```sql
-- Reclaim unused space without blocking reads or writes
REPACK (CONCURRENTLY) events;

-- Reclaim space and physically reorder rows to match an index
REPACK (CONCURRENTLY) events USING INDEX events_created_at_idx;
```

Running `REPACK` requires the `MAINTAIN` privilege on the table, and live progress appears in `pg_stat_progress_repack`.

:::advanced
### Operational caveats for `REPACK (CONCURRENTLY)`

The docs spell out several limits worth checking before running it in production:

- **Free disk space**: `REPACK` writes a fresh copy of the table and all its indexes before swapping files, so you need free space at least equal to the table plus its indexes (and extra space for temporary sort files if `USING INDEX` chooses a sequential scan plus sort).
- **Table restrictions**: `CONCURRENTLY` requires a primary key or an index-based replica identity. It cannot be used on partitioned tables, `UNLOGGED` tables, materialized views, or inside a transaction block.
- **Brief final lock**: Most of the work runs under `SHARE UPDATE EXCLUSIVE` while logical decoding captures concurrent changes. At the end, it still takes a brief `ACCESS EXCLUSIVE` lock to apply remaining changes and swap the files.
- **Don't use it for wraparound emergencies**: `REPACK` acts like a long-running transaction and can fail on very busy tables (more than ~104 million concurrent row updates/deletes) or if concurrent DDL runs. Stick to `VACUUM` for transaction ID wraparound.
- **MVCC note**: `REPACK (CONCURRENTLY)` is not MVCC-safe for concurrent transactions holding a snapshot taken before repacking started; after commit, the table can appear empty to those older snapshots.
:::

## `pg_plan_advice` and `pg_stash_advice`: plan stability without code deploys

The PostgreSQL planner usually picks solid plans, until a shift in data distribution flips an index scan into a slow sequential scan or picks a bad join order. When a query is buried inside an ORM, changing SQL and shipping a new build takes too long.

PostgreSQL 19 ships two companion extensions: **`pg_plan_advice`** and **`pg_stash_advice`**.

Once `pg_plan_advice` is loaded, `EXPLAIN` accepts a `PLAN_ADVICE` option that prints a compact advice string describing the planner's choices:

```sql
EXPLAIN (COSTS OFF, PLAN_ADVICE)
SELECT * FROM join_fact f JOIN join_dim d ON f.dim_id = d.id;
```

The output includes generated directives such as `JOIN_ORDER(f d)`, `HASH_JOIN(d)`, `SEQ_SCAN(f d)`, and `NO_GATHER(f d)`. You can trim it down to just the piece you care about and test it in a session with `SET pg_plan_advice.advice = 'JOIN_ORDER(f d)';`. Under the hood, it only narrows the planner's choices, so it will never force a semantically invalid plan.

Pair that with **`pg_stash_advice`** (loaded via `shared_preload_libraries`) to store advice strings in shared memory keyed by `query_id`, with optional disk persistence (`pg_stash_advice.tsv`):

```sql
SELECT pg_create_advice_stash('prod_hotfixes');
SELECT pg_set_stashed_advice('prod_hotfixes', 1234567890, 'JOIN_ORDER(f d)');
ALTER DATABASE app_db SET pg_stash_advice.stash_name = 'prod_hotfixes';
```

Every session using that stash automatically applies the advice whenever the matching `query_id` is planned, with zero application changes. The docs themselves advise restraint: pin only the queries that actually suffer from planner mistakes, and constrain as little as possible so the planner can still adapt as data grows.

## Cleaner logical replication and foreign tables

Several long-standing friction points in logical replication are gone in 19:

- **Enable logical replication without a restart.** When `wal_level = replica` (the default), creating the first logical replication slot automatically raises the effective WAL level to `logical`. Check the active level with the new `effective_wal_level` parameter.
- **Replicate sequences.** Zero-downtime major upgrades via logical replication used to require separate scripts to sync sequence values before cutover. `CREATE PUBLICATION` now supports `FOR ALL SEQUENCES` (and `FOR ALL TABLES, ALL SEQUENCES`).
- **Exclude tables from `FOR ALL TABLES`.** `CREATE PUBLICATION` adds an `EXCEPT` clause for skipping noisy or temporary tables:

```sql
CREATE PUBLICATION app_pub
FOR ALL TABLES EXCEPT (TABLE audit_logs, TABLE temp_imports), ALL SEQUENCES;
```

On the subscriber side, `CREATE SUBSCRIPTION` can pull its connection settings from an existing foreign server (such as a `postgres_fdw` server) via the `SERVER` clause. Subscriptions also add `retain_dead_tuples` so Postgres can detect update-vs-delete conflicts and report them in `pg_stat_subscription_stats`.

For **`postgres_fdw`**, the new `import_stats` option lets `ANALYZE` pull remote table statistics directly instead of sampling rows over the network, producing faster `ANALYZE` runs and more accurate plans on foreign tables.

## Performance, Async I/O, and Autovacuum

Even without touching any new SQL syntax, upgrading to 19 speeds up several common workloads:

- Foreign key checks got faster; in testing, bulk inserts into tables with foreign keys ran nearly 2x faster.
- `NOT IN` clauses now convert into more efficient anti-joins when `NULL` values cannot appear. The planner also adds **eager aggregation** (`enable_eager_aggregate`) to partially aggregate rows before a join and shrink intermediate row counts.
- Async I/O (introduced in PG 18) now scales workers dynamically between `io_min_workers` and `io_max_workers` when `io_method = worker` (the default). The older `io_workers` setting has been replaced.
- `LISTEN` and `NOTIFY` scale better under multi-channel workloads.

For busy clusters, **autovacuum** gets three practical upgrades: parallel index vacuuming (`autovacuum_max_parallel_workers`), a new priority scoring system to pick which tables to vacuum first (inspectable via `pg_stat_autovacuum_scores`), and opportunistic visibility map updates where regular read queries mark all-visible pages on the fly to reduce future vacuum work. `vacuumdb --analyze-only` also analyzes partitioned tables now when no specific tables are listed.

Monitoring gains `pg_stat_lock` (per-lock-type stats), `pg_stat_recovery`, an `IO` option for `EXPLAIN ANALYZE` (plus `auto_explain.log_io`) to surface Async I/O activity, and full-page image WAL bytes in `pg_stat_wal`, `EXPLAIN (ANALYZE, WAL)`, and vacuum/analyze logs.

## Default changes, security, and upgrade notes

A few behavioral changes in PostgreSQL 19 affect existing configs and upgrade checklists.

First, **`jit` is now disabled by default**. Postgres used to turn JIT on automatically based on planner cost estimates, which proved unreliable and often slowed down short OLTP queries. If you run heavy analytical workloads, set `jit = on` explicitly. Meanwhile, when Postgres is compiled with LZ4 support, `default_toast_compression` now defaults to **`lz4`** instead of `pglz` for faster compression and decompression.

On the security and TLS front, version 19 adds **server-side TLS SNI** via a new `pg_hosts.conf` file. One PostgreSQL server can now present different TLS certificates depending on the hostname a client connects to, which is handy for multi-tenant or multi-domain setups. Support for RADIUS authentication has been removed altogether because Postgres only supported RADIUS over UDP.

For password auth, MD5 was deprecated in PostgreSQL 18, and version 19 now logs a warning after every successful MD5 login. You can silence it temporarily with `md5_password_warnings`, though migrating to `scram-sha-256` is the real fix. A new `password_expiration_warning_threshold` setting (default 7 days) also warns users when their password is close to expiring.

From the [Migration to Version 19 section](https://www.postgresql.org/docs/19/release-19.html), check a few extra compatibility items before running `pg_upgrade`: `standard_conforming_strings` is now always on in the server (old dumps made with it off will not load cleanly), `io_workers` from PG 18 must be updated to `io_min_workers`/`io_max_workers`, and `pg_upgrade` blocks clusters that have CR/LF characters in database/role/tablespace names or legacy `btree_gist` indexes on `inet`/`cidr`.

## What stands out most?

Depending on how you use Postgres, here is where the biggest immediate wins sit:

| Real-world need | PostgreSQL 19 feature | Practical takeaway |
|---|---|---|
| Clean get-or-create without extra round trips | `INSERT ... ON CONFLICT DO SELECT` | Ready for app code right away; drops dummy `DO UPDATE` hacks |
| Primary/standby read-write splitting | `WAIT FOR LSN` | Great fit for DB client wrappers or poolers; always set `TIMEOUT` |
| Online bloat cleanup | `REPACK (CONCURRENTLY)` | Replaces `pg_repack` for standard tables with primary keys |
| Emergency query plan pinning | `pg_plan_advice` + `pg_stash_advice` | Use selectively as a surgical fix, not across every query |
| Zero-downtime logical replication upgrades | Restart-free enablement + `FOR ALL SEQUENCES` | Cuts two of the biggest operational headaches in cutovers |
| Upgrading from PostgreSQL 18 or earlier | `jit = off`, `lz4`, MD5 warnings, `io_min/max_workers` | Audit `postgresql.conf` and auth settings before `pg_upgrade` |

PostgreSQL 19 feels like a pragmatic release. Most of its headline additions directly fold everyday production workarounds and external tooling into core Postgres.

Sources: [PostgreSQL 19 release announcement](https://www.postgresql.org/about/news/postgresql-19-released-3449/), [PostgreSQL 19 Release Notes](https://www.postgresql.org/docs/19/release-19.html), and the documentation for [`REPACK`](https://www.postgresql.org/docs/19/sql-repack.html), [`WAIT`](https://www.postgresql.org/docs/19/sql-wait.html), [`INSERT`](https://www.postgresql.org/docs/19/sql-insert.html), [`COPY`](https://www.postgresql.org/docs/19/sql-copy.html), and [`pg_plan_advice`](https://www.postgresql.org/docs/19/pgplanadvice.html).
