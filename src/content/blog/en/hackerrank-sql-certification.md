---
title: "HackerRank SQL Certification: Solutions to Six Problems from Basic to Advanced"
seoTitle: "HackerRank SQL Certification: Solutions for All 3 Levels"
description: "Notes after earning all three HackerRank SQL certificates (Basic, Intermediate, Advanced): the six problem types I met, MySQL solutions, how I checked them against the sample data, and the traps that cost points."
pubDate: 2026-12-03T12:00:00+07:00
tags: [sql, mysql, hackerrank, certification, interview]
---

:::tldr
- HackerRank has three SQL certificates: **Basic, Intermediate, Advanced**. Each test I took had two questions, graded automatically by hidden test cases.
- **Basic:** `INNER JOIN` two tables on their primary key, then filter with `WHERE`. The traps are `>` vs `>=` and `AND` vs `OR`.
- **Intermediate:** join 3–5 tables, `GROUP BY` the right reporting unit, filter groups with `HAVING`, `SUM` then `ROUND`.
- **Advanced:** a pivot report with `SUM(CASE WHEN ...)`, and two-level aggregation (compute per day first, then sum per person).
- Before submitting: right number of columns, right sort order, joins that do not duplicate rows, rounding in the right place. Run the sample data, but never bend the logic to match one wrong sample.
:::

After years of front-end work, most of the SQL I touched went through an ORM. Now I am also aiming for Fullstack roles, so I wanted concrete proof that I can write SQL by hand. HackerRank offers three free SQL certificates, taken online and graded automatically. I took all three, one after another, and passed each.

This post covers the six questions I met (two per level), my MySQL solutions, and how I checked each solution against the sample data before pressing submit. The problem statements are summarized in my own words. The solutions match the sample data. HackerRank does not publish the hidden tests.

Pick **TL;DR** above for a quick review. **Advanced** adds window functions and a few harder variations.

## What the test looks like

Each test is timed and runs in the browser. You can pick the SQL dialect (I picked MySQL). Each question gives a schema, a few rows of sample data and the expected output. **Run** checks against the sample, **Submit** grades against the hidden tests.

What I learned after the first question: the output must match column by column and row by row. One extra debug column or the wrong sort direction fails the tests even when the logic is right.

## Basic 1: HR employees with a bonus of 5,000 or more

Two tables, `employee_information (employee_ID, name, division)` and `last_quarter_bonus (employee_ID, bonus)`, both keyed by `employee_ID`. Return the ID and name of every HR employee whose bonus last quarter was **5,000 or more**.

```sql
SELECT e.employee_ID, e.name
FROM employee_information AS e
INNER JOIN last_quarter_bonus AS b
    ON e.employee_ID = b.employee_ID
WHERE e.division = 'HR'
  AND b.bonus >= 5000;
```

Checking the sample:

| ID | Name | Division | Bonus | Selected? |
| --- | --- | --- | --- | --- |
| 1 | Julia | HR | 2000 | No |
| 2 | Samantha | Tech | 5500 | No |
| 3 | Richard | HR | 6240 | Yes |

Two easy mistakes. `OR` pulls in people outside HR with a high bonus. `>` misses anyone with exactly 5,000. The prompt says "5000 dollars or more", which means `>=`.

## Basic 2: profitable stocks

Two tables, `price_today` and `price_tomorrow`, both shaped `(stock_code, price)`. A stock is "profitable" when tomorrow's predicted price is **strictly greater** than today's. Return the codes in ascending order.

```sql
SELECT t.stock_code
FROM price_today AS t
INNER JOIN price_tomorrow AS p
    ON t.stock_code = p.stock_code
WHERE p.price > t.price
ORDER BY t.stock_code ASC;
```

| Code | Today | Tomorrow | Change | Selected? |
| --- | --- | --- | --- | --- |
| TITAN | 560 | 750 | 190 | Yes |
| MRF | 950 | 800 | -150 | No |
| GOOGL | 200 | 210 | 10 | Yes |

Result: `GOOGL`, `TITAN`. "Strictly greater" means equal prices do not count. No `DISTINCT` needed, since `stock_code` is the primary key in both tables and the join cannot duplicate rows.

Both Basic questions only test JOIN and WHERE. The hard part is reading the prompt carefully enough.

## Intermediate 1: agent and customer pairs with repeated contact

Three tables: `user_account` (agents), `customer`, and `contact`, where each `contact` row is one contact with a `user_account_id` and a `customer_id`. Find every (agent, customer) pair with **more than one** contact. Output the agent's ID, first and last name, the customer's ID and name, and the number of contacts. Sort by agent ID.

```sql
SELECT u.id, u.first_name, u.last_name,
       c.id, c.customer_name,
       COUNT(*) AS contact_count
FROM contact AS ct
JOIN user_account AS u ON ct.user_account_id = u.id
JOIN customer AS c ON ct.customer_id = c.id
GROUP BY u.id, u.first_name, u.last_name,
         c.id, c.customer_name
HAVING COUNT(*) > 1
ORDER BY u.id ASC;
```

The reporting unit is **a pair**, so the grouping uses both `u.id` and `c.id`. I add the name columns to `GROUP BY` because MySQL with `ONLY_FULL_GROUP_BY` can reject a `SELECT` column that is not part of the group.

`HAVING` filters after counting. `WHERE COUNT(*) > 1` does not work, because `WHERE` filters individual rows before there is anything to count.

Out of the 11 sample `contact` rows, only the pair (4, 7) shows up twice (contacts 1 and 10). The result is one row: `4 | Alex | Ferguson | 7 | Natural Cosmetics | 2`.

One small detail: Alex has `is_active = 0`. The prompt says nothing about status, so I do not filter on it. Adding a condition the prompt did not ask for is the fastest way to fail hidden tests.

## Intermediate 2: product sales per city

Five tables: `city`, `customer`, `invoice`, `invoice_item`, `product`. For each city and product pair with sales, return the city name, product name and total amount spent, rounded to 2 decimals. Sort by amount descending, then city name and product name ascending.

The data path: `invoice_item → invoice → customer → city`, plus `invoice_item → product` for the name.

```sql
SELECT ci.city_name, p.product_name,
       ROUND(SUM(ii.line_total_price), 2) AS total_amount
FROM invoice_item AS ii
JOIN invoice AS i ON ii.invoice_id = i.id
JOIN customer AS c ON i.customer_id = c.id
JOIN city AS ci ON c.city_id = ci.id
JOIN product AS p ON ii.product_id = p.id
GROUP BY ci.id, ci.city_name, p.id, p.product_name
ORDER BY total_amount DESC,
         ci.city_name ASC, p.product_name ASC;
```

I start from `invoice_item` because it has exactly the granularity I need: one product per row, with the amount actually paid. The schema has two columns that are easy to misuse:

- `invoice.total_price` is the total for the whole invoice. Summing it per product counts it several times, since one invoice holds several products.
- `product.current_price` is today's price and can differ from the selling price. The sample sells `Silk Pillowcase` at 95 while its current price is 170.

The full sample result, 9 rows:

| City | Product | Total |
| --- | --- | --- |
| Wien | Silk Pillowcase - SLIP | 9500.00 |
| London | Game Of Thrones - URBAN DECAY | 1300.00 |
| London | Capture Youth - DIOR | 1000.00 |
| Berlin | Advanced Night Repair - ESTÉE LAUDER | 950.00 |
| Berlin | Capture Youth - DIOR | 400.00 |
| Hamburg | Silk Pillowcase - SLIP | 360.00 |
| Berlin | Game Of Thrones - URBAN DECAY | 325.00 |
| Wien | Pore-Perfecting Moisturizer - TATCHA | 150.00 |
| London | Healthy Skin - KIEHL'S SINCE 1851 | 136.00 |

"For each city-product pair" means pairs with sales. Do not `CROSS JOIN` every city with every product.

## Advanced 1: transaction volume by mining algorithm and quarter

Two tables: `coins (code, name, algorithm)` and `transactions (coin_code, dt, volume)`. For each mining algorithm, return the total `volume` in each quarter of 2020 as four columns Q1 to Q4, with 6 decimals, sorted by algorithm name.

The result has one row per algorithm and one column per quarter. That is a pivot, and in MySQL the shortest way to write it is conditional aggregation:

```sql
SELECT c.algorithm,
  ROUND(SUM(CASE WHEN QUARTER(t.dt) = 1 THEN t.volume ELSE 0 END), 6) AS transactions_Q1,
  ROUND(SUM(CASE WHEN QUARTER(t.dt) = 2 THEN t.volume ELSE 0 END), 6) AS transactions_Q2,
  ROUND(SUM(CASE WHEN QUARTER(t.dt) = 3 THEN t.volume ELSE 0 END), 6) AS transactions_Q3,
  ROUND(SUM(CASE WHEN QUARTER(t.dt) = 4 THEN t.volume ELSE 0 END), 6) AS transactions_Q4
FROM coins AS c
LEFT JOIN transactions AS t
  ON c.code = t.coin_code
 AND t.dt >= '2020-01-01' AND t.dt < '2021-01-01'
GROUP BY c.algorithm
ORDER BY c.algorithm ASC;
```

How to read it: every transaction passes through all four `CASE` expressions. Only one returns `volume`, the other three return 0. `SUM` adds each column, so each transaction lands in exactly its own quarter.

A few decisions in this query:

- **Group by `algorithm`**, not `coin_code`. DOGE and LTC both use Scrypt, so they share one row. Scrypt Q3 = 8027.924009 (DOGE) + 1079.398703 (LTC) = 9107.322712.
- **Filter the year in `ON`**, not in `WHERE`. With a `LEFT JOIN`, a `WHERE` condition on the right table drops algorithms with no 2020 transactions and quietly turns it into an `INNER JOIN`.
- **Compare a range**, `>= '2020-01-01' AND < '2021-01-01'`, instead of `YEAR(dt) = 2020`. `dt` is a `YYYY-MM-DD HH:MM:SS` string, so string comparison still follows time order, and leaving the column unwrapped keeps an index usable.
- `ELSE 0` makes empty quarters come out as `0.000000` instead of `NULL`.

| Algorithm | Q1 | Q2 | Q3 | Q4 |
| --- | --- | --- | --- | --- |
| Ethash | 0.000000 | 14009.989638 | 0.000000 | 0.000000 |
| RandomX | 0.000000 | 0.000000 | 0.000000 | 1989.514313 |
| Scrypt | 9425.745465 | 0.000000 | 9107.322712 | 0.000000 |
| SHA-256 | 0.000000 | 7165.438963 | 971.325293 | 9776.150048 |

The sample includes transactions from 2019 and 2021. Forget the year filter and Scrypt Q4 picks up the DOGE transactions from November and December 2019.

## Advanced 2: weekend hours worked

One table, `attendance (timestamp, emp_id)`, where each row is a clock-in or a clock-out. For each employee, compute the total hours worked on Saturdays and Sundays. Hours **per day** are truncated to an integer: 00:45 to 10:45 is 10 hours, 00:46 to 10:45 is 9 hours. Sort by hours descending.

This needs two levels of aggregation: compute hours per day, truncate, then add up.

```sql
SELECT emp_id, SUM(daily_hours) AS work_hours
FROM (
    SELECT emp_id,
           DATE(`timestamp`) AS work_date,
           TIMESTAMPDIFF(HOUR, MIN(`timestamp`), MAX(`timestamp`)) AS daily_hours
    FROM attendance
    WHERE DAYOFWEEK(`timestamp`) IN (1, 7)
    GROUP BY emp_id, DATE(`timestamp`)
) AS daily_attendance
GROUP BY emp_id
ORDER BY work_hours DESC;
```

Inner level: `DAYOFWEEK` returns 1 for Sunday and 7 for Saturday. In each (employee, day) group, `MIN` is the clock-in and `MAX` the clock-out. `TIMESTAMPDIFF(HOUR, ...)` returns whole hours elapsed, so 08:36 to 17:40 gives 9, not 9.07.

Outer level: add those integers per employee.

If you aggregate in one level instead, summing minutes for the whole month and dividing by 60, the result comes out higher, because the leftover minutes from each day add up to extra hours. The prompt truncates per day, so the two levels must stay separate.

This question has one detail worth pointing out. The sample is July 2021 for employee 747, and the expected output is `747 | 67`. Adding it up by hand:

| Weekend days | Whole hours |
| --- | --- |
| 03, 04, 10, 11 | 9 + 9 + 9 + 8 = 35 |
| 17, 18, 24, 25 | 9 + 8 + 8 + 7 = 32 |
| 31 (Saturday, 08:01–17:54) | 9 |
| Total | 76 |

The explanation in the prompt only adds the first eight days to reach 67 and skips the 31st. A query with the correct logic returns 76. I kept the query as is and did not add a condition to exclude the 31st. A condition written just for the sample data is almost certainly wrong for the hidden tests.

:::advanced
### The same problem with window functions

If one day has several sessions (in, out for lunch, back in, home), `MIN`/`MAX` counts the break as work. Then you need to pair each clock-in with its clock-out. MySQL 8 has window functions, which keeps this short:

```sql
WITH ordered AS (
  SELECT emp_id,
         `timestamp` AS ts,
         DATE(`timestamp`) AS work_date,
         ROW_NUMBER() OVER (
           PARTITION BY emp_id, DATE(`timestamp`)
           ORDER BY `timestamp`
         ) AS rn
  FROM attendance
  WHERE DAYOFWEEK(`timestamp`) IN (1, 7)
),
sessions AS (
  SELECT emp_id, work_date, ts AS time_in,
         LEAD(ts) OVER (PARTITION BY emp_id, work_date ORDER BY ts) AS time_out,
         rn
  FROM ordered
),
daily AS (
  SELECT emp_id, work_date,
         TIMESTAMPDIFF(MINUTE, time_in, time_out) AS minutes
  FROM sessions
  WHERE rn % 2 = 1          -- odd rows are clock-ins, the next row is the clock-out
)
SELECT emp_id, SUM(FLOOR(total_minutes / 60)) AS work_hours
FROM (
  SELECT emp_id, work_date, SUM(minutes) AS total_minutes
  FROM daily
  GROUP BY emp_id, work_date
) AS per_day
GROUP BY emp_id
ORDER BY work_hours DESC;
```

This assumes clock-ins and clock-outs always come in pairs. Real data often misses a badge swipe, so in production I would add an event type column (`in`/`out`) instead of guessing from the order.

### Pivoting when the columns are not fixed

`SUM(CASE WHEN ...)` works when you know the columns up front (four quarters). When the columns are dynamic, say one per month in a user-selected range, MySQL has no `PIVOT` like SQL Server. The usual options:

- Return long-format data (`algorithm, quarter, total`) and pivot in the application. I pick this when the result goes straight to the front end to draw a chart.
- Build dynamic SQL with `GROUP_CONCAT`, then `PREPARE`/`EXECUTE`. It works, but it is hard to read and hard to review.

### `GROUP BY` and `ONLY_FULL_GROUP_BY`

Since MySQL 5.7, `ONLY_FULL_GROUP_BY` is on by default. Try this:

```sql
SELECT u.id, u.first_name, COUNT(*)
FROM contact ct JOIN user_account u ON ct.user_account_id = u.id
GROUP BY u.id;
```

MySQL accepts it, because it detects that `first_name` is functionally dependent on the primary key `u.id`. Group by a non-key column, or go through a subquery, and the same kind of query gets rejected. So I still list every selected column in `GROUP BY`: it is safer across databases, and readers do not have to guess.
:::

## The checklist I run before pressing Submit

The logical processing order of a `SELECT` explains most of the mistakes I have made:

| Step | Role | Example from this post |
| --- | --- | --- |
| `FROM` / `JOIN` | Pick sources, join tables | `ON e.employee_ID = b.employee_ID` |
| `WHERE` | Filter rows | `bonus >= 5000` |
| `GROUP BY` | Group by the reporting unit | `emp_id, work_date` |
| `HAVING` | Filter groups after aggregation | `COUNT(*) > 1` |
| `SELECT` | Compute and pick columns | `SUM(volume)` |
| `ORDER BY` | Sort the final result | `total_amount DESC` |

`ORDER BY` runs after `SELECT`, so it can use the alias `total_amount`. `WHERE` runs before, so it cannot.

And the quick checklist:

1. Right number of columns, right column order, no leftover debug columns.
2. Join on the right keys. A wrong join duplicates rows, and `SUM` and `COUNT` grow without any error.
3. `>` or `>=`, `ASC` or `DESC`: reread the prompt word by word.
4. `GROUP BY` the right reporting unit. Filter rows with `WHERE`, filter groups with `HAVING`.
5. Round at the last step, to the right number of digits. Check day, month and year boundaries.
6. Run the sample data, then think up edge cases: empty groups, `NULL` values, equal prices.

## More practice

Change one detail in any of these problems and you get a new one. I used these variations to review:

| Variation | Approach |
| --- | --- |
| HR bonus above 5,000, sorted by bonus descending | Change `>=` to `>`, add `ORDER BY b.bonus DESC` |
| Pairs with 3 or more contacts | `HAVING COUNT(*) >= 3` |
| Total revenue per city | Drop `product` from `GROUP BY`, keep `SUM(line_total_price)` |
| Coin report per month | `MONTH(dt)` with 12 `SUM(CASE WHEN ...)` columns |
| Sunday hours only | `DAYOFWEEK(...) = 1` |

## Are the three certificates worth it

For me, yes, because the goal was specific: show that I can write SQL without an ORM. The tests are free, and each certificate has a verification link I can put on my CV.

They do not replace experience designing schemas, adding indexes or reading `EXPLAIN` on real data. That part takes real projects. But after these six problems, a query that joins four or five tables no longer slows me down.
