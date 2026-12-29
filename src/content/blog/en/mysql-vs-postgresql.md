---
title: "MySQL vs PostgreSQL in late 2026: MySQL 9.7 LTS vs PostgreSQL 19"
seoTitle: "MySQL vs PostgreSQL in late 2026: which should you pick?"
description: "Comparing MySQL (9.7 LTS, 26.10) and PostgreSQL (18, 19) in late 2026: release lifecycles, SQL ergonomics, JSONB vs JSON Duality Views, vector search for AI, MVCC internals, and a practical framework to choose."
pubDate: 2026-12-29T11:15:00+07:00
category: devops
tags: [mysql, postgresql, database, sql, comparison]
---

:::tldr
- Latest versions at the end of December 2026: **MySQL 9.7 LTS** (supported until April 2034), **MySQL 8.4 LTS** (until April 2032), and calendar-versioned **MySQL 26.10** Innovation; **MySQL 8.0** hit end of life (EOL) on April 30, 2026. On the Postgres side: **PostgreSQL 19** (released November 19, 2026, supported until November 2031) and **PostgreSQL 18** (`18.7`, still the common default on managed clouds); **PostgreSQL 14** hit EOL on November 12, 2026.
- 2026 broke several old stereotypes: Oracle moved the **Hypergraph Optimizer**, full DML for **JSON Duality Views**, and five previously Enterprise-only components into **MySQL 9.7 Community Edition**. PostgreSQL 19 added **`REPACK (CONCURRENTLY)`**, **`WAIT FOR LSN`**, **`INSERT ... ON CONFLICT DO SELECT`**, and restart-free logical replication.
- In the Stack Overflow Developer Survey 2026 (`n = 12,061`), **PostgreSQL ranks #1 at 57.9%**, well ahead of **MySQL at #3 with 35.1%** (behind SQLite at 42.1%).
- For AI and vector search: **PostgreSQL + `pgvector`** is production-tested across nearly every managed host. **MySQL 9.x Community** includes the `VECTOR` column type, yet `DISTANCE()` remains restricted to MySQL HeatWave/MySQL AI and upstream native vector indexes are still in development.
- Short rule of thumb: default to **PostgreSQL** for greenfield apps, complex SQL, `jsonb`, Row-Level Security, or vector search. Pick or stay on **MySQL** when your stack, framework (WordPress, Laravel), or sharding setup (Vitess, InnoDB Cluster) already centers on it.
:::

Most "MySQL is faster for reads, PostgreSQL is better for complex queries" advice on the internet is over a decade old. If your mental model of either database is still anchored in MySQL 5.7 or PostgreSQL 12, late 2026 looks very different.

Both engines hit major milestones this year that are forcing real upgrade decisions. MySQL 8.0 reached community end of life in April 2026, right as MySQL 9.7 LTS shipped and Oracle switched Innovation releases to calendar versioning (`26.7`, `26.10`). On the PostgreSQL side, version 14 reached EOL on November 12, 2026, and PostgreSQL 19 shipped one week later.

Here is where both databases actually stand at the end of December 2026, based on their official release notes and docs, focusing on the differences that show up in code, operations, and long-term cost.

## Versions, lifecycle, and licensing in late 2026

| Dimension | MySQL (late Dec 2026) | PostgreSQL (late Dec 2026) |
| --- | --- | --- |
| Latest release | 26.10.0.1 (Innovation, Oct 2026) | 19.0 (Nov 19, 2026) |
| Recommended for production | 9.7 LTS (`9.7.4.1`) or 8.4 LTS (`8.4.13.1`) | 18 (`18.7`), or 19 after 19.1 (Feb 11, 2027) |
| Recent 2026 EOL | MySQL 8.0 (Apr 30, 2026) | PostgreSQL 14 (Nov 12, 2026) |
| Support window | LTS 8 years (9.7 to Apr 2034, 8.4 to Apr 2032) | 5 years per major (PG 19 to Nov 2031, PG 18 to Nov 2030) |
| Patch cadence | Quarterly (LTS and Innovation) | Moving to every 2 months from Feb 2027 (announced Dec 11, 2026) |
| License and governance | GPLv2 (dual-licensed), Oracle-stewarded | PostgreSQL License (MIT/BSD-like), community-governed |
| Adoption (Stack Overflow 2026) | 35.1% (#3, down from 40.5% in 2025) | 57.9% (#1, up from 55.6% in 2025) |

Two operational details stand out immediately.

First is the **support window**. MySQL's 8-year LTS window (5 years Premier plus 3 years Extended) beats PostgreSQL's 5-year cycle. For internal systems that rarely schedule major upgrades, MySQL 9.7 LTS gives you runway until April 2034. PostgreSQL ships a major release every year, supports skipping multiple versions with `pg_upgrade` (for instance, jumping straight from 14 to 18), and starting February 2027 will ship minor updates every two months on the second Thursday of even-numbered months to deliver security fixes faster.

Second is **licensing and the Community vs Enterprise split**. Everything in PostgreSQL core ships under a single permissive license with no paywalled Enterprise tier. MySQL splits features between Community Edition and Enterprise Edition. To Oracle's credit, 2026 brought a clear pivot back toward Community Edition, including moving upstream open-source development to the public `mysql-server` GitHub repository. Even so, a few modern features remain gated behind paid editions or Oracle Cloud, as we will see with vector search below.

On adoption, the [Stack Overflow Developer Survey 2026](https://survey.stackoverflow.co/2026/technology) (published October 2026, `n = 12,061`) keeps PostgreSQL at #1 and the most admired database. That reflects momentum across managed Postgres providers (Supabase, Neon, Cloud SQL, AlloyDB, Aurora) and AI workloads. Still, MySQL's 35.1% represents an enormous production footprint, mature DBA tooling, and ubiquitous hosting.

## What changed in 2025–2026

Before comparing SQL and internals, it helps to clear out outdated assumptions from older releases.

### MySQL 9.7 LTS and calendar Innovation releases (26.7 / 26.10)

**MySQL 9.7 LTS** (released April 21, 2026) rolled up the 9.0–9.6 Innovation cycle and opened several Enterprise features to everyone:

- **The Hypergraph Optimizer is now in Community Edition.** MySQL's classic optimizer relies on left-deep join trees, which work fine on simple lookups and miss strong plans on complex multi-table joins. The Hypergraph Optimizer models queries as a hypergraph and uses dynamic programming to search a much broader plan space. It is off by default; test it at session scope on slow reporting queries first:

```sql
SET optimizer_switch = 'hypergraph_optimizer=on';
```

- **Five Enterprise components moved to Community.** Four cover replication and HA observability: Replication Applier Metrics, Group Replication Flow Control Statistics, Group Replication Resource Manager, and Group Replication Primary Election (with `group_replication_elect_prefers_most_updated` to favor the most up-to-date secondary on failover). The fifth is **Telemetry**, letting metrics and traces flow natively to Prometheus and OpenTelemetry.
- **Container and upgrade fixes.** MySQL 9.7 respects Linux `cpuset` cgroup limits in Kubernetes instead of sizing thread pools against all host CPUs. A new `replica_allow_higher_version_source` variable lets an older replica connect to a newer primary for smoother rolling upgrades, and `caching_sha2_password` gained PBKDF2 with SHA-512 hash storage without client changes.
- **Calendar-versioned Innovation track (`26.7`, `26.10`).** MySQL 26.7 (July 2026) introduced the Change Stream Applier (CSA) for multi-threaded replication. MySQL 26.10 (October 2026) brought MySQL REST Service (MRS) directly into the server as a component, moved Health Monitor (CPU, memory, and disk forecasting via Performance Schema) into Community, and added the WebAuthn plugin for FIDO/passwordless auth in Community Edition.

### PostgreSQL 18 and PostgreSQL 19

Two back-to-back releases tackled many of the classic complaints teams used to raise about running Postgres in production:

- **PostgreSQL 18** (September 2025) introduced the **Async I/O** subsystem, **B-tree skip scan** (using composite indexes even when the leading column is absent), native `uuidv7()`, virtual generated columns by default, `RETURNING OLD` / `NEW`, temporal `WITHOUT OVERLAPS` constraints, OAuth 2.0 auth, and parallel GIN index builds.
- **PostgreSQL 19** (November 2026) added built-in **`REPACK (CONCURRENTLY)`** to reclaim table bloat online without blocking reads or writes, **`WAIT FOR LSN`** for read-your-writes consistency on standbys, **`INSERT ... ON CONFLICT DO SELECT`** for single-statement get-or-create, **`pg_plan_advice` / `pg_stash_advice`** to stabilize plans by `query_id`, restart-free logical replication from `wal_level = replica` with `FOR ALL SEQUENCES`, and parallel index autovacuum. I covered these changes in detail in [my PostgreSQL 19 breakdown](/en/blog/postgresql-19/).

One practical note at the end of December 2026: PostgreSQL 19 is still at `19.0` and in preview on clouds such as Cloud SQL and AlloyDB. For a brand-new production deployment today, starting on **PostgreSQL 18 (`18.7`)** and planning the jump to 19 after `19.1` lands (scheduled for February 11, 2027) is the conservative move.

## SQL ergonomics and data integrity

For everyday `SELECT`, `INNER JOIN`, `GROUP BY`, CTEs, and window functions, MySQL 9.7 and PostgreSQL 19 feel close. The real gaps show up when you enforce strict business rules or write safe migrations.

### Get-or-create and `RETURNING`

Suppose you want to insert a tag if it does not exist, or return the existing row with its `id` if the `slug` already exists.

In **PostgreSQL 19**, it takes one statement and one network round trip:

```sql
INSERT INTO tags (slug, label)
VALUES ('postgresql', 'PostgreSQL')
ON CONFLICT (slug) DO SELECT
RETURNING id, slug, label;
```

In **MySQL 9.7**, there is still no `RETURNING` clause (and still no native `FULL OUTER JOIN`, which has to be emulated with `LEFT JOIN UNION RIGHT JOIN`). You typically combine `INSERT IGNORE` or `INSERT ... ON DUPLICATE KEY UPDATE` with a follow-up `SELECT`:

```sql
INSERT IGNORE INTO tags (slug, label)
VALUES ('mysql', 'MySQL');

SELECT id, slug, label
FROM tags
WHERE slug = 'mysql';
```

On high-throughput endpoints or workflows that need to lock the fetched row inside the same transaction (`DO SELECT FOR UPDATE` in PG 19), cutting out the extra round trip and race condition is a real win.

### Transactional DDL and schema strictness

Migrations are where teams switching between the two notice the biggest day-to-day difference:

- **PostgreSQL supports transactional DDL.** You can wrap multiple `CREATE TABLE`, `ALTER TABLE`, and `DROP COLUMN` statements in `BEGIN ... COMMIT`. If step three fails, `ROLLBACK` restores the schema cleanly. (A few operations, such as `CREATE INDEX CONCURRENTLY` and `REPACK (CONCURRENTLY)`, remain outside transaction blocks.)
- **MySQL issues an implicit commit before most DDL statements.** If a migration runs four `ALTER TABLE` statements and fails on the third, the first two are already committed. Recovery means writing a manual reverse migration or restoring a backup.

PostgreSQL also offers tighter guardrails inside the database itself:

- **Partial indexes** index only the subset of rows you actually query, shrinking RAM and disk footprint. For example, indexing only pending orders:

```sql
CREATE INDEX idx_orders_pending
ON orders (created_at)
WHERE status = 'pending';
```

MySQL 9.7 still lacks partial indexes. You can approximate them with a generated column that evaluates to `NULL` for excluded rows and index that column, though it takes more boilerplate and requires matching the expression in queries.

- **Richer types and Row-Level Security (RLS).** Postgres ships with native `ARRAY`, `RANGE` (`tstzrange`, `int4range`), `INET`/`CIDR`, `UUID`, custom domains, and **Row-Level Security** for database-enforced multi-tenant isolation. MySQL has no native RLS, leaving tenant filtering to application queries.

In exchange, MySQL's defaults can be forgiving in ways web apps appreciate. Its default collation (`utf8mb4_0900_ai_ci`) is case-insensitive, so lookups on emails or usernames rarely surprise you, whereas PostgreSQL defaults to case-sensitive comparisons unless you configure nondeterministic ICU collations or normalize values on write.

## JSON, vector search, and AI workloads

### JSONB vs JSON Duality Views

Both engines handle semi-structured JSON well, with different design philosophies:

- **PostgreSQL `jsonb`** stores JSON in a decomposed binary format and pairs it with **GIN indexes**, allowing fast containment and key lookups across arbitrary nested paths without declaring extra columns up front:

```sql
CREATE INDEX idx_events_payload_gin
ON events USING gin (payload jsonb_path_ops);

SELECT id FROM events
WHERE payload @> '{"plan": "pro", "region": "ap-southeast-1"}';
```

- **MySQL `JSON`** also stores binary JSON internally, yet indexing nested fields requires generated columns (or functional/multi-valued indexes) backed by B-tree indexes. Where MySQL does something genuinely distinctive is **JSON Relational Duality Views**, which gained full `INSERT`, `UPDATE`, and `DELETE` support (including `AUTO_INCREMENT` keys) in **MySQL 9.7 Community Edition**, followed by per-field ETAG (`CHECK` / `NO CHECK`) and mutability (`UPDATE` / `NO UPDATE`) controls in 26.10. You keep normalized relational tables underneath while reading and writing JSON documents through the view.

### Vector search for AI apps

If your roadmap includes RAG, semantic search, or storing embeddings next to transactional data, the late-2026 gap is still wide:

- **PostgreSQL + `pgvector`**: production-proven, supports both **HNSW** and **IVFFlat** indexes plus half-precision and binary quantization, and lets you filter relational metadata and rank vector similarity in one SQL query. Nearly every managed Postgres host (RDS, Cloud SQL, Supabase, Neon, AlloyDB) supports it out of the box.
- **MySQL**: Community Edition has the `VECTOR` column type and conversion helpers (`STRING_TO_VECTOR`, `VECTOR_TO_STRING`, `VECTOR_DIM`). However, the **`DISTANCE()`** similarity function is still limited to **MySQL HeatWave on OCI and MySQL AI**, outside Community and Commercial downloads. Native open-source vector indexes are actively being built (Oracle's November 16, 2026 engineering update discusses evaluating HNSW, IVF, ScaNN, and Vamana), meaning they have not shipped to stable Community yet. If you stay in the MySQL ecosystem and need open-source vector search today, your options are testing the tech preview in **Percona Server for MySQL 9.7.4-4** (released December 17, 2026 with `DISTANCE()` and HNSW) or pairing MySQL with a dedicated vector store.

:::advanced
### Under the hood: storage, MVCC, and connection models

Many operational and performance differences between MySQL and PostgreSQL trace straight back to two architectural choices.

#### 1. Clustered index + Undo log (InnoDB) vs Heap + Dead tuples (PostgreSQL)

**MySQL (InnoDB)** stores table rows directly inside the **primary key** B-tree (a clustered index). Every secondary index stores the primary key value rather than a physical disk address.

- Primary key lookups walk one B-tree and fetch the full row immediately.
- Secondary index lookups (unless covered by the index) do two lookups: secondary index to get the primary key, then a lookup into the clustered index.
- `UPDATE` modifies rows in place and writes old versions to the **undo log** for MVCC and rollback. Table bloat stays low, and there is no `VACUUM` subsystem to tune.
- Practical consequence: primary key design matters heavily on InnoDB. Random UUIDv4 primary keys cause constant page splits and inflate every secondary index. Stick to `BIGINT AUTO_INCREMENT` or time-ordered keys like UUIDv7.

**PostgreSQL** stores rows in an unordered **heap**. Every index, including the primary key, points directly to the physical tuple location (`ctid`).

- An `UPDATE` appends a new tuple version to the heap and marks the old one dead (no undo log means `ROLLBACK` is nearly instant).
- On tables with many indexes, updates can touch multiple indexes unless a HOT (Heap-Only Tuple) update applies (no indexed columns modified and free space on the same page).
- Dead tuples rely on **autovacuum** to reclaim space and prevent transaction ID wraparound. Write-heavy tables need closer monitoring for bloat and autovacuum tuning, though PostgreSQL 19 eases this considerably with parallel index autovacuum and built-in `REPACK (CONCURRENTLY)`.

#### 2. Thread-per-connection vs Process-per-connection

**MySQL** uses an OS thread per client connection. Per-connection memory stays light, so a single MySQL instance handles hundreds or even a few thousand direct connections comfortably.

**PostgreSQL** forks an OS process per connection. Isolation is strong, while per-connection memory and context-switching overhead climb much faster. For Kubernetes microservices or serverless runtimes (Next.js on Vercel, Cloudflare Workers, AWS Lambda), putting a pooler like **PgBouncer**, **PgCat**, or RDS Proxy in front of PostgreSQL is standard practice from early on.
:::

## Replication, scaling, and day-2 operations

Both databases scale to massive production workloads, using different operational toolkits:

- **High availability and read replicas.** MySQL pairs battle-tested binlog replication with **InnoDB Cluster / Group Replication** and **ProxySQL**. Moving the Group Replication observability components and Telemetry into 9.7 Community closed a long-standing operational blind spot for self-hosted clusters. PostgreSQL pairs physical streaming replication with **Patroni** (automated failover) and **pgBackRest** (backups and PITR). PostgreSQL 19 also smooths out two recurring headaches: `WAIT FOR LSN` gives you read-your-writes consistency on standbys, and logical replication can now be turned on without a restart and replicates `SEQUENCE` state too.
- **Horizontal sharding.** If your write load outgrows a single primary, MySQL has **Vitess**, proven at massive scale at YouTube, Slack, and GitHub. PostgreSQL counters with **Citus** and a fast-growing cloud-native storage tier (Neon, Aurora, AlloyDB).
- **Performance reality check.** Skip synthetic one-number benchmarks. For most web apps, schema design, proper indexing, query shape, buffer memory, and NVMe I/O matter far more than the database brand. Where engine characteristics do show up in 2026: InnoDB remains very clean for simple primary-key OLTP and hot-row updates without vacuum overhead; PostgreSQL pulls ahead on deep joins, analytics, `jsonb` filtering, specialized index types, and heavy mixed read/write concurrency. If complex joins are slow on MySQL 9.7, benchmark with the Hypergraph Optimizer enabled before considering a full engine switch.

## PostgreSQL's extensibility and where its ecosystem is heading

If you only compare day-one CRUD queries, MySQL 9.7 and PostgreSQL 19 look closer than ever. Where PostgreSQL pulls ahead over a 3–5 year horizon is headroom: what happens when a product outgrows plain tables and starts needing search, analytics, or AI-agent workflows.

### One engine covering more workloads through extensions

PostgreSQL lets extensions hook deep into custom data types, index access methods, and query execution. Teams used to spin up two or three extra datastores shortly after MVP (one for search, one for vectors, another for reporting). With Postgres in late 2026, `CREATE EXTENSION` lets you postpone that operational sprawl for years:

- **Established domain extensions:** `pgvector` for semantic search, `PostGIS` for geospatial queries, and `TimescaleDB` for time-series data.
- **The 2025–2026 analytics and lakehouse wave:** `pg_duckdb` (MIT-licensed, v1.0 production-ready since September 2025, in public preview on Azure Database for PostgreSQL) embeds DuckDB's vectorized columnar engine inside Postgres so you can run analytical queries without copying tables out. `pg_lake` (Apache-2.0, open-sourced by Snowflake from Crunchy Data Warehouse in late 2025) writes transactional Apache Iceberg tables and queries Parquet, CSV, and JSON in object storage directly with SQL. In September 2026, Amazon Aurora PostgreSQL shipped native Iceberg and Parquet querying powered by an embedded DuckDB engine too.

You should still move heavy multi-terabyte warehouse workloads off your primary OLTP node. Even so, keeping standard Postgres SQL as the front door into an Iceberg lakehouse saves small and mid-sized teams months of brittle ETL glue.

### Cloud investment and AI-agent infrastructure converging on Postgres

Another practical signal when making a multi-year infrastructure bet is where major data platforms are putting their engineering budget. Across 2025–2026, **Databricks** acquired **Neon** to build **Lakebase** (serverless Postgres with separated compute and object storage that scales to zero), **Snowflake** acquired **Crunchy Data** to back Snowflake Postgres and `pg_lake`, and even **PlanetScale** (long synonymous with MySQL and Vitess) added PostgreSQL support.

That convergence unlocks a workflow that matters a lot in the era of coding agents and automated CI: **copy-on-write database branching**. On Neon / Lakebase or Supabase, an agent or test pipeline can spin up an isolated branch with full schema, realistic data, and roles in seconds, run a risky migration or agent task, and discard the branch while speaking 100% standard open-source Postgres SQL. As new cloud platforms standardize around the Postgres wire protocol, apps built on Postgres inherit new tooling and hosting competition without rewriting application code.

### Core engineering actively closing its classic gaps

For years, the two fair critiques of PostgreSQL were table bloat management and the memory cost of its process-per-connection model.

Bloat and I/O already saw major breakthroughs across the last two releases: Async I/O in version 18, followed by `REPACK (CONCURRENTLY)`, auto-scaling I/O workers, and parallel index autovacuum in version 19. Looking toward **PostgreSQL 20** (planned for September 2027) and beyond, core hackers are actively pushing **multithreading** forward (migrating global state into thread-local session state, tracked on the [PostgreSQL Multithreading wiki](https://wiki.postgresql.org/wiki/Multithreading)).

To be clear, PostgreSQL already uses all CPU cores today through its **multi-process** design, where each connection and parallel query worker runs in its own single-threaded OS process. Moving to multithreading aims to lower per-connection RAM, share session caches more easily, and reduce context-switching overhead when a server handles thousands of concurrent connections.

Just as important, all of that progress happens under community governance and a permissive license. You get steady annual majors (plus bimonthly minor security updates starting in 2027) with very little risk of a single vendor locking new core capabilities behind an Enterprise tier. For a database choice that typically stays with a product for five to ten years, that long-term trajectory carries real weight.

## Which one should you pick?

Here is the quick decision flow I use when starting a new project:

```mermaid
flowchart TD
  Start["Pick a database"] --> Q1{"Stack or team already runs MySQL?"}
  Q1 -->|"Yes (WordPress, Laravel, MySQL DBAs)"| Q2{"Need pgvector, PostGIS, RLS, or advanced SQL soon?"}
  Q2 -->|"No"| PickMySQL["Pick or upgrade to MySQL 9.7 LTS / 8.4 LTS"]
  Q2 -->|"Yes"| PickPG["Pick PostgreSQL 18 (or 19 after 19.1)"]
  Q1 -->|"No (greenfield project)"| Q3{"Need Vitess sharding or MySQL-only hosting?"}
  Q3 -->|"Yes"| PickMySQL
  Q3 -->|"No"| PickPG
```

Mapped to common real-world situations:

| Scenario | Lean toward | Why |
| --- | --- | --- |
| New SaaS, API, or startup with no legacy constraints | **PostgreSQL 18 / 19** | Richer SQL, transactional DDL, strong extensions, broad cloud momentum |
| AI apps needing RAG, embeddings, and metadata filters | **PostgreSQL + `pgvector`** | Production-ready on nearly every cloud without adding a separate vector DB |
| Multi-tenant B2B app with strict tenant isolation | **PostgreSQL** | Native Row-Level Security (RLS) and clean schema separation |
| Geospatial or time-series workloads | **PostgreSQL** | `PostGIS` and `TimescaleDB` are unmatched in maturity |
| WordPress, Magento, existing Laravel apps, shared hosting | **MySQL 9.7 LTS / 8.4 LTS** | Native ecosystem fit and lowest friction |
| Extreme horizontal OLTP sharding | **MySQL + Vitess** | Battle-tested sharding layer for very high write scale |
| Long support window (8 years) with few major upgrades | **MySQL 9.7 LTS** | Supported until April 2034 vs PostgreSQL's 5-year major cycle |
| Stuck on EOL MySQL 8.0 or PostgreSQL 14 | **Upgrade within the same engine** | Moving to MySQL 8.4/9.7 LTS or PG 18 is far cheaper and safer than cross-engine migration |

That last row is worth emphasizing. If your production system is sitting on MySQL 8.0 (EOL since April 2026) and runs smoothly, upgrading to MySQL 8.4 LTS or 9.7 LTS almost always beats a risky cross-engine migration to PostgreSQL. On the other hand, if you are starting from a blank slate in late 2026 with no MySQL ecosystem ties, **PostgreSQL** is the easiest default to recommend.

Sources: [MySQL 9.7 Release Notes](https://dev.mysql.com/doc/relnotes/mysql/9.7/en/), [Oracle MySQL Blog on 9.7 Community](https://blogs.oracle.com/mysql/mysql-9-7-is-out-and-the-community-wins), [MySQL 26.10 GA announcement](https://blogs.oracle.com/mysql/mysql-26-10-is-here), [MySQL Vector Indexes engineering update (Nov 2026)](https://blogs.oracle.com/mysql/mysql-development-as-it-happens-part-2-vector-indexes), [Percona Server 9.7 Vector Search](https://www.percona.com/blog/introducing-vector-search-in-percona-server-for-mysql/), [PostgreSQL 19 release announcement](https://www.postgresql.org/about/news/postgresql-19-released-3449/), [PostgreSQL bimonthly minor release schedule](https://www.postgresql.org/about/news/changes-to-the-postgresql-minor-release-schedule-3482/), [PostgreSQL Roadmap](https://www.postgresql.org/developer/roadmap/), [PostgreSQL Multithreading wiki](https://wiki.postgresql.org/wiki/Multithreading), [Amazon Aurora PostgreSQL Iceberg & Parquet](https://aws.amazon.com/blogs/aws/amazon-aurora-postgresql-now-supports-direct-querying-of-apache-iceberg-and-parquet-data-in-your-data-lake/), [ClickHouse Postgres analytics extensions overview (2026)](https://clickhouse.com/resources/engineering/best-postgres-extensions-for-analytics-2026), and [Stack Overflow Developer Survey 2026](https://survey.stackoverflow.co/2026/technology).
