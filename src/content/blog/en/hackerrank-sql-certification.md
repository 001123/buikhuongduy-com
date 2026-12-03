---
title: "HackerRank SQL Certification: Six Problem Patterns from Basic to Advanced"
seoTitle: "HackerRank SQL Certification: 6 Problem Patterns to Know"
description: "Notes after earning all three HackerRank SQL certificates (Basic, Intermediate, Advanced): the six problem patterns that come up, one self-written practice problem per pattern with a MySQL solution, how to check against sample data, and the traps that cost points."
pubDate: 2026-12-03T12:00:00+07:00
tags: [sql, mysql, hackerrank, certification, interview]
---

:::tldr
- HackerRank has three SQL certificates: **Basic, Intermediate, Advanced**. Each test I took had two questions, graded automatically by hidden test cases.
- **Basic:** `INNER JOIN` two tables on their primary key, then filter with `WHERE`. The traps are `>` vs `>=` and `AND` vs `OR`.
- **Intermediate:** join 3–5 tables, `GROUP BY` the right reporting unit, filter groups with `HAVING`, `SUM` then `ROUND`.
- **Advanced:** a pivot report with `SUM(CASE WHEN ...)`, and two-level aggregation (compute per day first, then sum per entity).
- Before submitting: right number of columns, right sort order, joins that do not duplicate rows, rounding in the right place. Run the sample data, but never bend the logic to match a sample.
:::

After years of front-end work, most of the SQL I touched went through an ORM. Now I am also aiming for Fullstack roles, so I wanted concrete proof that I can write SQL by hand. HackerRank offers three free SQL certificates, taken online and graded automatically. I took all three, one after another, and passed each.

My verification links:

- [SQL (Basic)](https://www.hackerrank.com/certificates/a5f9606eb957)
- [SQL (Intermediate)](https://www.hackerrank.com/certificates/53b4465723da)
- [SQL (Advanced)](https://www.hackerrank.com/certificates/859d96040442)

I am not publishing the real test questions. HackerRank reuses them across candidates, and posting the answers would let anyone copy them. Instead, for each pattern I met, I wrote my own practice problem using the same technique, with different tables, data and requirements. The sample data and results in this post are all checked, and the script that creates the data is at the end.

Pick **TL;DR** above for a quick review. **Advanced** adds window functions and a few harder variations.

## What the test looks like

Each test is timed and runs in the browser. You can pick the SQL dialect (I picked MySQL). Each question gives a schema, a few rows of sample data and the expected output. **Run** checks against the sample, **Submit** grades against the hidden tests.

What I learned after the first question: the output must match column by column and row by row. One extra debug column or the wrong sort direction fails the tests even when the logic is right.

## Basic, pattern 1: join two tables, filter on two conditions

Practice problem: a library has `members (member_id, name, branch)` and `monthly_loans (member_id, books_borrowed)`, both keyed by `member_id`. Return the ID and name of every member of the `Hanoi` branch who borrowed **10 or more** books this month.

```sql
SELECT m.member_id, m.name
FROM members AS m
INNER JOIN monthly_loans AS l
    ON m.member_id = l.member_id
WHERE m.branch = 'Hanoi'
  AND l.books_borrowed >= 10;
```

| ID | Name | Branch | Books | Selected? |
| --- | --- | --- | --- | --- |
| 1 | An | Hanoi | 12 | Yes |
| 2 | Binh | Hue | 15 | No |
| 3 | Chi | Hanoi | 10 | Yes |
| 4 | Dung | Hanoi | 7 | No |

Two easy mistakes, and the sample is built to catch both. `OR` pulls in Binh (in Hue, but a heavy borrower). `>` misses Chi, who borrowed exactly 10. Prompts often say "or more" or "at least", and both mean `>=`.

## Basic, pattern 2: compare the same key across two tables

Practice problem: two tables, `midterm (student_code, score)` and `final_exam (student_code, score)`. A student "improved" when the final score is **strictly greater** than the midterm score. Return the student codes in ascending order.

```sql
SELECT m.student_code
FROM midterm AS m
INNER JOIN final_exam AS f
    ON m.student_code = f.student_code
WHERE f.score > m.score
ORDER BY m.student_code ASC;
```

| Code | Midterm | Final | Change | Selected? |
| --- | --- | --- | --- | --- |
| S03 | 72 | 72 | 0 | No |
| S01 | 65 | 78 | 13 | Yes |
| S04 | 80 | 85 | 5 | Yes |
| S02 | 90 | 84 | -6 | No |

Result: `S01`, `S04`. This time "strictly greater" means `>`, so S03 with an equal score does not count. The rows are inserted out of order, so forgetting `ORDER BY` fails right away. No `DISTINCT` needed, since `student_code` is the primary key in both tables and the join cannot duplicate rows.

The Basic level only tests JOIN and WHERE. The hard part is reading the prompt carefully enough.

## Intermediate, pattern 1: count per pair, filter with HAVING

Practice problem: three tables, `mentor (id, full_name, is_active)`, `student (id, student_name)` and `session (id, mentor_id, student_id)`, where each `session` row is one tutoring session. Find every (mentor, student) pair with **3 or more** sessions. Output the mentor's ID and name, the student's ID and name, and the session count. Sort by mentor ID.

```sql
SELECT m.id, m.full_name,
       s.id, s.student_name,
       COUNT(*) AS session_count
FROM session AS x
JOIN mentor AS m ON x.mentor_id = m.id
JOIN student AS s ON x.student_id = s.id
GROUP BY m.id, m.full_name, s.id, s.student_name
HAVING COUNT(*) >= 3
ORDER BY m.id ASC;
```

The reporting unit is **a pair**, so the grouping uses both `m.id` and `s.id`. Grouping by mentor alone gives that mentor's total sessions across all students. I add the name columns to `GROUP BY` because MySQL with `ONLY_FULL_GROUP_BY` can reject a `SELECT` column that is not part of the group.

`HAVING` filters after counting. `WHERE COUNT(*) >= 3` does not work, because `WHERE` filters individual rows before there is anything to count.

Out of the 10 sample `session` rows, the pairs (Lan, Quan) and (Nga, Vy) both have 3 sessions. (Minh, Phong) has 2 and drops out:

| Mentor ID | Mentor | Student ID | Student | Sessions |
| --- | --- | --- | --- | --- |
| 1 | Lan | 2 | Quan | 3 |
| 3 | Nga | 4 | Vy | 3 |

Nga has `is_active = 0`. The prompt says nothing about status, so do not filter on it. Adding a condition the prompt did not ask for is the fastest way to fail hidden tests. At the Intermediate level, I found this the easiest mistake to make: you see an `is_active` column and want to use it.

## Intermediate, pattern 2: walk a five-table chain, then SUM

Practice problem: a coffee chain has `region`, `store`, `orders`, `order_item` and `menu_item`. For each region and menu item pair with sales, return the region name, item name and total revenue rounded to 2 decimals. Sort by revenue descending, then region name and item name ascending.

The data path: `order_item → orders → store → region`, plus `order_item → menu_item` for the item name.

```sql
SELECT r.region_name, mi.item_name,
       ROUND(SUM(oi.line_amount), 2) AS revenue
FROM order_item AS oi
JOIN orders AS o ON oi.order_id = o.id
JOIN store AS s ON o.store_id = s.id
JOIN region AS r ON s.region_id = r.id
JOIN menu_item AS mi ON oi.menu_item_id = mi.id
GROUP BY r.id, r.region_name, mi.id, mi.item_name
ORDER BY revenue DESC,
         r.region_name ASC, mi.item_name ASC;
```

I start from `order_item` because it has exactly the granularity I need: one item per row, with the amount actually paid. The schema has two columns that are easy to misuse, and this pattern almost always includes them:

- `orders.order_total` is the total for the whole order. Summing it per item counts it several times, since one order holds several items.
- `menu_item.current_price` is today's list price. The sample has one Phin Coffee sold on promotion at 1.75 while the list price is 2.50.

Sample result:

| Region | Item | Revenue |
| --- | --- | --- |
| South | Salted Coffee | 19.20 |
| North | Salted Coffee | 9.60 |
| North | Phin Coffee | 7.50 |
| Central | Coconut Coffee | 7.00 |
| North | Coconut Coffee | 7.00 |
| South | Phin Coffee | 6.40 |
| North | Peach Tea | 6.00 |
| Central | Phin Coffee | 1.75 |

The two 7.00 rows tie, so the secondary sort `region_name ASC` puts Central before North. Without it, the order of those two rows depends on the database, and a hidden test can fail. "Each region and item pair" means pairs with sales. Do not `CROSS JOIN` every combination.

## Advanced, pattern 1: pivot with SUM(CASE WHEN)

Practice problem: `stations (code, name, region)` and `rainfall (station_code, measured_at, mm)`. For each region, return total rainfall in each quarter of 2025 as four columns Q1 to Q4, rounded to 2 decimals, sorted by region name.

The result has one row per region and one column per quarter. That is a pivot, and in MySQL the shortest way to write it is conditional aggregation:

```sql
SELECT s.region,
  ROUND(SUM(CASE WHEN QUARTER(r.measured_at) = 1 THEN r.mm ELSE 0 END), 2) AS q1,
  ROUND(SUM(CASE WHEN QUARTER(r.measured_at) = 2 THEN r.mm ELSE 0 END), 2) AS q2,
  ROUND(SUM(CASE WHEN QUARTER(r.measured_at) = 3 THEN r.mm ELSE 0 END), 2) AS q3,
  ROUND(SUM(CASE WHEN QUARTER(r.measured_at) = 4 THEN r.mm ELSE 0 END), 2) AS q4
FROM stations AS s
LEFT JOIN rainfall AS r
  ON s.code = r.station_code
 AND r.measured_at >= '2025-01-01' AND r.measured_at < '2026-01-01'
GROUP BY s.region
ORDER BY s.region ASC;
```

How to read it: every measurement passes through all four `CASE` expressions. Only one returns `mm`, the other three return 0. `SUM` adds each column, so each measurement lands in exactly its own quarter.

A few decisions in this query:

- **Group by `region`**, not by station. Each region has several stations that must share one row. Central Q4 = 210.5 (Da Nang) + 185.2 (Hue) = 395.70.
- **Filter the year in `ON`**, not in `WHERE`. With a `LEFT JOIN`, a `WHERE` condition on the right table drops regions with no 2025 data and quietly turns it into an `INNER JOIN`.
- **Compare a range**, `>= '2025-01-01' AND < '2026-01-01'`, instead of `YEAR(measured_at) = 2025`. Leaving the column unwrapped keeps an index usable.
- `ELSE 0` makes empty quarters come out as `0.00` instead of `NULL`.

| Region | Q1 | Q2 | Q3 | Q4 |
| --- | --- | --- | --- | --- |
| Central | 0.00 | 5.10 | 0.00 | 395.70 |
| North | 23.80 | 0.00 | 171.20 | 0.00 |
| South | 0.00 | 42.70 | 61.30 | 0.00 |

The sample deliberately includes a reading from late December 2024 in Hanoi and one from early January 2026 in Hue. Forget the year filter and North Q1 and Central Q1 come out wrong.

## Advanced, pattern 2: two-level aggregation

Practice problem: a parking garage logs `parking_log (event_time, plate)`, one row per entry or exit. Each car enters once and leaves once per day. Weekend parking is billed by the hour, **rounded up per day**: 45 minutes bills 1 hour, 185 minutes bills 4. For each plate, compute total billed hours on Saturdays and Sundays, sorted descending.

This needs two levels of aggregation: compute hours per day, round, then add up.

```sql
SELECT plate, SUM(billed_hours) AS weekend_hours
FROM (
    SELECT plate,
           DATE(event_time) AS park_date,
           CEIL(TIMESTAMPDIFF(MINUTE, MIN(event_time), MAX(event_time)) / 60) AS billed_hours
    FROM parking_log
    WHERE DAYOFWEEK(event_time) IN (1, 7)
    GROUP BY plate, DATE(event_time)
) AS daily
GROUP BY plate
ORDER BY weekend_hours DESC;
```

Inner level: `DAYOFWEEK` returns 1 for Sunday and 7 for Saturday. In each (plate, day) group, `MIN` is the entry and `MAX` the exit. Take the minutes, then `CEIL(... / 60)` rounds up per day.

Outer level: add those integers per plate.

| Plate | Day | Minutes | Billed hours |
| --- | --- | --- | --- |
| 29A-123 | Sat 2025-06-07 | 185 | 4 |
| 29A-123 | Sun 2025-06-08 | 60 | 1 |
| 29A-123 | Sat 2025-06-14 | 45 | 1 |
| 51G-888 | Sat 2025-06-07 | 525 | 9 |
| 51G-888 | Sun 2025-06-15 | 121 | 3 |

Result: `51G-888 | 12`, `29A-123 | 6`. The Monday and Wednesday rows in the sample are dropped by `WHERE`.

If you aggregate in one level instead, summing minutes and rounding once, 29A-123 gets only `CEIL(290 / 60) = 5` and 51G-888 gets 11. The rule rounds per day, so the two levels must stay separate. Some prompts round down instead (`TIMESTAMPDIFF(HOUR, ...)` already truncates), but the two-level shape stays the same.

:::advanced
### Several visits per day: window functions

If a car enters and leaves several times a day, `MIN`/`MAX` also counts the time it was gone. Then you need to pair each entry with its exit. MySQL 8 has window functions, which keeps this short:

```sql
WITH ordered AS (
  SELECT plate,
         event_time AS ts,
         DATE(event_time) AS park_date,
         ROW_NUMBER() OVER (
           PARTITION BY plate, DATE(event_time)
           ORDER BY event_time
         ) AS rn
  FROM parking_log
  WHERE DAYOFWEEK(event_time) IN (1, 7)
),
visits AS (
  SELECT plate, park_date, ts AS time_in,
         LEAD(ts) OVER (PARTITION BY plate, park_date ORDER BY ts) AS time_out,
         rn
  FROM ordered
),
per_day AS (
  SELECT plate, park_date,
         SUM(TIMESTAMPDIFF(MINUTE, time_in, time_out)) AS total_minutes
  FROM visits
  WHERE rn % 2 = 1          -- odd rows are entries, the next row is the exit
  GROUP BY plate, park_date
)
SELECT plate, SUM(CEIL(total_minutes / 60)) AS weekend_hours
FROM per_day
GROUP BY plate
ORDER BY weekend_hours DESC;
```

This assumes entries and exits always come in pairs. Real data often misses a scan, so in production I would add an event type column (`in`/`out`) instead of guessing from the order.

### Pivoting when the columns are not fixed

`SUM(CASE WHEN ...)` works when you know the columns up front (four quarters). When the columns are dynamic, say one per month in a user-selected range, MySQL has no `PIVOT` like SQL Server. The usual options:

- Return long-format data (`region, quarter, total`) and pivot in the application. I pick this when the result goes straight to the front end to draw a chart.
- Build dynamic SQL with `GROUP_CONCAT`, then `PREPARE`/`EXECUTE`. It works, but it is hard to read and hard to review.

### `GROUP BY` and `ONLY_FULL_GROUP_BY`

Since MySQL 5.7, `ONLY_FULL_GROUP_BY` is on by default. Try this:

```sql
SELECT m.id, m.full_name, COUNT(*)
FROM session x JOIN mentor m ON x.mentor_id = m.id
GROUP BY m.id;
```

MySQL accepts it, because it detects that `full_name` is functionally dependent on the primary key `m.id`. Group by a non-key column, or go through a subquery, and the same kind of query gets rejected. So I still list every selected column in `GROUP BY`: it is safer across databases, and readers do not have to guess.
:::

## The checklist I run before pressing Submit

The logical processing order of a `SELECT` explains most of the mistakes I have made:

| Step | Role | Example from this post |
| --- | --- | --- |
| `FROM` / `JOIN` | Pick sources, join tables | `ON m.member_id = l.member_id` |
| `WHERE` | Filter rows | `books_borrowed >= 10` |
| `GROUP BY` | Group by the reporting unit | `plate, DATE(event_time)` |
| `HAVING` | Filter groups after aggregation | `COUNT(*) >= 3` |
| `SELECT` | Compute and pick columns | `SUM(mm)` |
| `ORDER BY` | Sort the final result | `revenue DESC` |

`ORDER BY` runs after `SELECT`, so it can use the alias `revenue`. `WHERE` runs before, so it cannot.

And the quick checklist:

1. Right number of columns, right column order, no leftover debug columns.
2. Join on the right keys. A wrong join duplicates rows, and `SUM` and `COUNT` grow without any error.
3. `>` or `>=`, `ASC` or `DESC`: reread the prompt word by word.
4. `GROUP BY` the right reporting unit. Filter rows with `WHERE`, filter groups with `HAVING`.
5. Round at the last step, to the right number of digits, in the right direction (up or down). Check day, month and year boundaries.
6. Run the sample data, then think up edge cases: empty groups, `NULL` values, ties.
7. If the expected sample output looks wrong, reread the prompt first. Never add a condition just to match the sample. It is almost certainly wrong for the hidden tests.

## More practice

Change one detail in any of these problems and you get a new one:

| Variation | Approach |
| --- | --- |
| More than 10 books, sorted by books descending | Change `>=` to `>`, add `ORDER BY l.books_borrowed DESC` |
| Mentor and student pairs with exactly 2 sessions | `HAVING COUNT(*) = 2` |
| Total revenue per region | Drop `menu_item` from `GROUP BY`, keep `SUM(line_amount)` |
| Rainfall per month | `MONTH(measured_at)` with 12 `SUM(CASE WHEN ...)` columns |
| Bill Sundays only, rounding down | `DAYOFWEEK(...) = 1` and `FLOOR` instead of `CEIL` |

## Sample data to run yourself

The script below creates every table and row for all six problems. The result tables above come from exactly this data. Paste it into MySQL 8 (or an online sandbox such as DB Fiddle), then run each query, or write your own first and compare.

```sql
-- Basic 1
CREATE TABLE members (member_id INT PRIMARY KEY, name VARCHAR(64), branch VARCHAR(32));
CREATE TABLE monthly_loans (member_id INT PRIMARY KEY, books_borrowed INT);
INSERT INTO members VALUES (1,'An','Hanoi'),(2,'Binh','Hue'),(3,'Chi','Hanoi'),(4,'Dung','Hanoi');
INSERT INTO monthly_loans VALUES (1,12),(2,15),(3,10),(4,7);

-- Basic 2
CREATE TABLE midterm (student_code VARCHAR(8) PRIMARY KEY, score INT);
CREATE TABLE final_exam (student_code VARCHAR(8) PRIMARY KEY, score INT);
INSERT INTO midterm VALUES ('S03',72),('S01',65),('S04',80),('S02',90);
INSERT INTO final_exam VALUES ('S03',72),('S01',78),('S04',85),('S02',84);

-- Intermediate 1
CREATE TABLE mentor (id INT PRIMARY KEY, full_name VARCHAR(64), is_active INT);
CREATE TABLE student (id INT PRIMARY KEY, student_name VARCHAR(64));
CREATE TABLE session (id INT PRIMARY KEY, mentor_id INT, student_id INT);
INSERT INTO mentor VALUES (1,'Lan',1),(2,'Minh',1),(3,'Nga',0);
INSERT INTO student VALUES (1,'Phong'),(2,'Quan'),(3,'Thao'),(4,'Vy');
INSERT INTO session VALUES (1,1,2),(2,3,4),(3,1,2),(4,2,1),(5,3,4),
  (6,1,3),(7,3,4),(8,2,1),(9,1,2),(10,2,3);

-- Intermediate 2
CREATE TABLE region (id INT PRIMARY KEY, region_name VARCHAR(32));
CREATE TABLE store (id INT PRIMARY KEY, store_name VARCHAR(64), region_id INT);
CREATE TABLE orders (id INT PRIMARY KEY, store_id INT, order_total DECIMAL(8,2));
CREATE TABLE menu_item (id INT PRIMARY KEY, item_name VARCHAR(64), current_price DECIMAL(8,2));
CREATE TABLE order_item (id INT PRIMARY KEY, order_id INT, menu_item_id INT,
  quantity INT, unit_price DECIMAL(8,2), line_amount DECIMAL(8,2));
INSERT INTO region VALUES (1,'North'),(2,'Central'),(3,'South');
INSERT INTO store VALUES (1,'Hoan Kiem',1),(2,'Cau Giay',1),(3,'Hai Chau',2),
  (4,'District 1',3),(5,'Thu Duc',3);
INSERT INTO orders VALUES (1,1,13.50),(2,2,9.60),(3,3,8.75),(4,4,19.20),(5,5,6.40),(6,1,7.00);
INSERT INTO menu_item VALUES (1,'Phin Coffee',2.50),(2,'Salted Coffee',3.20),
  (3,'Coconut Coffee',3.50),(4,'Peach Tea',2.80);
INSERT INTO order_item VALUES (1,1,1,3,2.50,7.50),(2,1,4,2,3.00,6.00),(3,2,2,3,3.20,9.60),
  (4,3,3,2,3.50,7.00),(5,3,1,1,1.75,1.75),(6,4,2,4,3.20,12.80),(7,4,1,2,3.20,6.40),
  (8,5,2,2,3.20,6.40),(9,6,3,2,3.50,7.00);

-- Advanced 1
CREATE TABLE stations (code VARCHAR(8), name VARCHAR(64), region VARCHAR(32));
CREATE TABLE rainfall (station_code VARCHAR(8), measured_at VARCHAR(19), mm DECIMAL(8,2));
INSERT INTO stations VALUES ('HN01','Lang','North'),('HP01','Phu Lien','North'),
  ('DN01','Da Nang','Central'),('HU01','Hue','Central'),('SG01','Tan Son Nhat','South');
INSERT INTO rainfall VALUES
  ('HN01','2024-12-28 06:00:00',12.4),('HN01','2025-02-14 07:00:00',8.2),
  ('HP01','2025-03-30 18:00:00',15.6),('HN01','2025-07-21 15:00:00',96.3),
  ('HP01','2025-08-02 16:00:00',74.9),('DN01','2025-10-15 03:00:00',210.5),
  ('HU01','2025-11-03 22:00:00',185.2),('DN01','2025-04-09 11:00:00',5.1),
  ('SG01','2025-06-18 14:00:00',42.7),('SG01','2025-09-25 17:00:00',61.3),
  ('HU01','2026-01-05 09:00:00',33.0),('SG01','2025-01-20 10:00:00',0.0);

-- Advanced 2
CREATE TABLE parking_log (event_time DATETIME, plate VARCHAR(16));
INSERT INTO parking_log VALUES
  ('2025-06-07 08:10:00','29A-123'),('2025-06-07 11:15:00','29A-123'),
  ('2025-06-08 09:00:00','29A-123'),('2025-06-08 10:00:00','29A-123'),
  ('2025-06-09 08:00:00','29A-123'),('2025-06-09 17:00:00','29A-123'),
  ('2025-06-14 13:20:00','29A-123'),('2025-06-14 14:05:00','29A-123'),
  ('2025-06-07 07:55:00','51G-888'),('2025-06-07 16:40:00','51G-888'),
  ('2025-06-11 09:00:00','51G-888'),('2025-06-11 18:00:00','51G-888'),
  ('2025-06-15 10:30:00','51G-888'),('2025-06-15 12:31:00','51G-888');
```

## Are the three certificates worth it

For me, yes, because the goal was specific: show that I can write SQL without an ORM. The tests are free, and each certificate has a verification link I can put on my CV.

They do not replace experience designing schemas, adding indexes or reading `EXPLAIN` on real data. That part takes real projects. But after these six patterns, a query that joins four or five tables no longer slows me down.
