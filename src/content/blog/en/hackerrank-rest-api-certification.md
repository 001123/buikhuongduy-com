---
title: "HackerRank REST API Certification: Pagination, Letting the Server Count, and Merging Two Queries"
seoTitle: "HackerRank REST API Certification: Techniques to Know"
description: "Notes after earning HackerRank's REST API (Intermediate) certificate: three techniques for calling paginated APIs in JavaScript, one self-written practice problem each running on a local mock API, common bugs and a checklist before submitting."
pubDate: 2026-12-05T14:00:00+07:00
category: hackerrank
tags: [rest-api, javascript, nodejs, hackerrank, certification]
---

:::tldr
- HackerRank's **REST API (Intermediate)** certificate: my test had two questions. Each one calls a paginated JSON API with `fetch` and returns a number. Graded by hidden test cases.
- **Pagination:** fetch page 1, read `total_pages`, loop to the end. Reading only page 1 is the most common bug.
- **Let the server count:** if the API filters by exact value and returns `total`, count with `total` instead of downloading everything.
- **Merge two queries:** one entity can sit in two different fields (sender, receiver). Query each field and merge, and watch for records that match both.
- Small bugs that bite: numbers that arrive as strings (`+` turns into concatenation), hand-built query strings with no encoding, adding up `data.length` instead of reading `total`.
:::

After [the three SQL certificates](/en/blog/hackerrank-sql-certification/) and [the two Problem Solving certificates](/en/blog/hackerrank-problem-solving-certification/), I took HackerRank's REST API certificate. Same goal as before: check whether my API-calling skills are as solid as I think they are, with no libraries and no Postman next to me.

Result: [REST API (Intermediate)](https://www.hackerrank.com/certificates/7067bc717159).

[The post on the JavaScript certificates](/en/blog/hackerrank-javascript-certification/) also has a section on paginated API calls. This one goes all in on the REST side: filtering on the server, counting with `total`, merging two queries, and the small bugs of building URLs by hand.

Like the previous two posts, this one **does not reproduce the test questions**. I pulled out the techniques the test checks and wrote my own practice problem for each. So you can run them, I wrote a small mock API that runs locally, with made-up orders and money transfers. Every result printed in this post comes from running the code against that mock.

Pick **TL;DR** above for a quick review. **Advanced** adds parallel page fetching, a concurrency limit and retries.

## What the test looks like

You work in the browser, against a timer. I picked JavaScript (Node.js). Each question describes a public JSON API, its response format, an `async` function to complete and a few sample cases. The template already reads input and writes output; you only write the function body.

Node.js 18 and later ship `fetch`, so you need neither `axios` nor `https.get`. If your template runs an older Node or hints at `https`, it still works, just with more code.

Responses from APIs like this usually look something like:

```json
{
  "page": 1,
  "per_page": 10,
  "total": 41,
  "total_pages": 5,
  "data": [{ "id": 2, "city": "Can Tho", "status": "paid", "total": "255" }]
}
```

Three fields matter: `total` is the number of matching records across **all pages**, `total_pages` is the page count, and `data` is only the current page. Every question revolves around these three.

## A mock API to practice on

Save the file below as `mock-api.mjs` and run `node mock-api.mjs`. Nothing to install.

```js
// mock-api.mjs: a tiny paginated JSON API for practice. Run: node mock-api.mjs
import { createServer } from "node:http";

let seed = 42;
const rand = (n) => (seed = (seed * 48271) % 2147483647) % n;
const pick = (list) => list[rand(list.length)];

const cities = ["Ha Noi", "Da Nang", "Hue", "Can Tho"];
const statuses = ["pending", "paid", "shipped", "delivered", "cancelled"];
const owners = ["Lan Anh", "Minh & Co", "Quoc Bao", "Thu Ha"];

const orders = Array.from({ length: 137 }, (_, i) => ({
  id: i + 1,
  city: pick(cities),
  status: pick(statuses),
  total: String(10 + rand(491)), // numbers arrive as strings, on purpose
}));
const accounts = owners.map((owner, i) => ({ owner, number: `AC${100 + i}` }));
const transfers = Array.from({ length: 64 }, (_, i) => {
  const from = pick(accounts).number;
  const to = rand(8) === 0 ? from : pick(accounts).number; // a few self-transfers
  return { id: i + 1, from, to, amount: String(5 + rand(196)) };
});

const tables = { orders, accounts, transfers };
const PER_PAGE = 10;

createServer((req, res) => {
  const url = new URL(req.url, "http://localhost");
  const rows = tables[url.pathname.replace("/api/", "")];
  if (!rows) return res.writeHead(404).end();

  const page = Number(url.searchParams.get("page") ?? 1);
  url.searchParams.delete("page");
  // Exact-match filter on any field, compared as strings.
  const matched = rows.filter((row) =>
    [...url.searchParams].every(([key, value]) => String(row[key]) === value),
  );
  res.setHeader("Content-Type", "application/json");
  res.end(JSON.stringify({
    page,
    per_page: PER_PAGE,
    total: matched.length,
    total_pages: Math.ceil(matched.length / PER_PAGE),
    data: matched.slice((page - 1) * PER_PAGE, page * PER_PAGE),
  }));
}).listen(3001, () => console.log("Mock API on http://localhost:3001/api"));
```

The mock has three resources: `/api/orders`, `/api/accounts`, `/api/transfers`. It filters by the exact value of any field, for example `/api/orders?city=Hue&status=paid&page=2`. The data comes from a fixed seed, so you get the same numbers as this post.

All the solutions below share one function that fetches a single page:

```js
const BASE = "http://localhost:3001/api";

async function getPage(resource, filters, page) {
  const params = new URLSearchParams({ ...filters, page });
  const res = await fetch(`${BASE}/${resource}?${params}`);
  if (!res.ok) throw new Error(`${resource} page ${page}: HTTP ${res.status}`);
  return res.json();
}
```

## Technique 1: walk every page

Practice problem: compute the **total value** of all orders in one city. For `"Can Tho"` the answer is `10388`.

```js
async function fetchAll(resource, filters) {
  const rows = [];
  let page = 1;
  let totalPages = 1;
  do {
    const body = await getPage(resource, filters, page);
    rows.push(...body.data);
    totalPages = body.total_pages;
    page++;
  } while (page <= totalPages);
  return rows;
}

async function cityTotal(city) {
  const orders = await fetchAll("orders", { city });
  return orders.reduce((sum, order) => sum + Number(order.total), 0);
}

await cityTotal("Can Tho"); // 10388
```

`do...while` fits because you don't know the page count up front. You need page 1 before you can read `total_pages`. When nothing matches, the mock returns `total_pages: 0`, and the loop runs exactly once and stops.

The two bugs I find easiest to hit here:

| What you wrote | Result for `"Can Tho"` |
| --- | --- |
| Read only page 1 | `2742` (10 of 41 orders) |
| `sum + order.total` (forgot `Number`) | `"0255483723262061352661..."` |
| Correct | `10388` |

The second row happens because `total` is a string in the JSON. `0 + "255"` is `"0255"`, and from then on every `+` concatenates. Sample cases tend to be small, so this sometimes passes them and then fails the hidden tests. My habit: when a numeric field sits inside quotes, wrap it in `Number()` the moment I read it.

## Technique 2: let the server count

Practice problem: count the **open** orders, meaning status `pending`, `paid` or `shipped`. The answer is `80`.

The blunt approach downloads all 137 orders (14 pages) and filters on the client. But the API already filters by exact value, and `total` is already counted across all pages. So each status needs **one** request: read `total`, never touch `data`.

```js
async function countOpenOrders() {
  const open = ["pending", "paid", "shipped"];
  const totals = await Promise.all(
    open.map((status) => getPage("orders", { status }, 1).then((body) => body.total)),
  );
  return totals.reduce((a, b) => a + b, 0);
}

await countOpenOrders(); // 80
```

That's 3 requests instead of 14, and the 3 run in parallel thanks to `Promise.all`.

This works when the groups you add up **don't overlap** and **cover** the whole condition. An order has exactly one status, so adding three `total`s counts nothing twice. If the condition is "a value within a range" and the field only has a few possible values, you can split into one group per value the same way. When the condition depends on arithmetic across fields that the API can't filter, you have to download and filter on the client.

The question I ask every time I read the prompt: **what can the API filter, and does `total` already answer the question?** The query parameter description usually holds the hint.

A related bug: counting with `body.data.length`. That number is at most `per_page`, not the total.

## Technique 3: one entity, two roles

Practice problem: given an account owner's name, compute the **net balance** from transfers: money received minus money sent. For `"Minh & Co"` the answer is `77`.

Two things to handle. First, transfers store account numbers, not names, so you look up the account number first. Second, an account can appear in `from` or in `to`, and the API filters one field at a time. There is no "from = X or to = X". So you send two separate queries and merge them.

```js
async function netBalance(owner) {
  const { data } = await getPage("accounts", { owner }, 1);
  if (data.length === 0) return 0;
  const account = data[0].number;

  const [sent, received] = await Promise.all([
    fetchAll("transfers", { from: account }),
    fetchAll("transfers", { to: account }),
  ]);
  const sum = (rows) => rows.reduce((s, t) => s + Number(t.amount), 0);
  return sum(received) - sum(sent);
}

await netBalance("Minh & Co"); // 77
```

The lookup has to finish first (you need the account number), while the `from` and `to` branches are independent and run in parallel. Each branch walks its own pages.

The name `"Minh & Co"` is deliberate. If you build the URL by hand, like `` `${BASE}/accounts?owner=${owner}` ``, the `&` splits the query in two and the server receives `owner=Minh `. Result: no account found, the function returns `0`, and nothing tells you anything went wrong. `URLSearchParams` encodes it as `owner=Minh+%26+Co`. Spaces, `&` and accented letters are all handled. Competition names, city names and people's names in these prompts often contain spaces, so I always use `URLSearchParams` instead of concatenating.

### Records that match both queries

The mock has a few transfers from an account to itself (`from` and `to` are the same account). Such a record shows up in **both** results. For the net balance that's fine: it is added once and subtracted once. But if the question were "total money flowing through the account", adding both lists counts it twice.

| Account `AC101` | Transfers | Amount |
| --- | --- | --- |
| Sent (`from`) | 22 | 1892 |
| Received (`to`) | 21 | 1969 |
| Self-transfers (in both) | 9 | 830 |
| Money through, added naively | 43 | 3861 (wrong) |
| Money through, deduplicated by `id` | 34 | 3031 |

Deduplicate by `id`:

```js
async function moneyThrough(account) {
  const [sent, received] = await Promise.all([
    fetchAll("transfers", { from: account }),
    fetchAll("transfers", { to: account }),
  ]);
  const unique = new Map([...sent, ...received].map((t) => [t.id, t]));
  return [...unique.values()].reduce((s, t) => s + Number(t.amount), 0);
}

await moneyThrough("AC101"); // 3031
```

Before merging two queries, I ask: can a record match both, and if so, how many times does the question want it counted?

:::advanced
### Fetch the remaining pages in parallel

`fetchAll` above is sequential: page 2 waits for page 1, page 3 waits for page 2. But once page 1 is in, you know `total_pages`, and the remaining pages don't depend on each other:

```js
async function fetchAllParallel(resource, filters) {
  const first = await getPage(resource, filters, 1);
  const rest = await Promise.all(
    Array.from({ length: Math.max(first.total_pages - 1, 0) }, (_, i) =>
      getPage(resource, filters, i + 2),
    ),
  );
  return [first, ...rest].flatMap((body) => body.data);
}
```

With 5 pages, the wait drops from roughly 5 round trips to roughly 2. `Promise.all` keeps results in the order you passed them, so `data` stays in page order.

During the test I still used the sequential version. It reads easily, it's hard to get wrong, and with a few dozen pages the speed difference doesn't matter. The parallel version pays off with many pages and high latency.

### Limit concurrent requests

Firing 200 requests at once at a real API usually earns you `429 Too Many Requests`. A small pool keeps at most `limit` requests in flight:

```js
async function mapWithLimit(items, limit, worker) {
  const results = new Array(items.length);
  let next = 0;
  async function run() {
    while (next < items.length) {
      const i = next++;
      results[i] = await worker(items[i]);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, run));
  return results;
}

// pages 2..N, at most 4 in flight
const pages = Array.from({ length: totalPages - 1 }, (_, i) => i + 2);
const bodies = await mapWithLimit(pages, 4, (p) => getPage("orders", {}, p));
```

`next++` is safe here because JavaScript is single-threaded: between two `await`s nobody else can read `next`.

### Retry transient errors

With real APIs, `429` and `5xx` are often temporary. Retry a few times, waiting longer each time, and set a timeout so one hung request doesn't hold the whole function:

```js
async function fetchJson(url, { retries = 3 } = {}) {
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
    if (res.ok) return res.json();
    const retryable = res.status === 429 || res.status >= 500;
    if (!retryable || attempt >= retries) throw new Error(`HTTP ${res.status}: ${url}`);
    await new Promise((r) => setTimeout(r, 200 * 2 ** attempt)); // 200, 400, 800 ms
  }
}
```

Other `4xx` errors (`400`, `404`) are not retried, because sending the same request again will fail the same way. If the server sends a `Retry-After` header, wait for that instead of guessing.

The test doesn't need any of this, since its mock API is stable. I keep it here because it is the biggest gap between code that passes the test and code that runs against a real API.

### Count the requests

One lens I find useful: the cost of these problems lives in the **number of requests** more than in client-side loops. Let `N` be the records you need to read and `K` be `per_page`:

| Approach | Requests |
| --- | --- |
| Download everything, filter on the client | `⌈all records / K⌉` |
| Filter on the server, walk every page | `⌈N / K⌉` (at least 1) |
| Filter on the server, read only `total` | 1 per group |
| Two roles | 1 lookup + the page count of each branch |

Estimating this before writing code points you the right way: if the server can filter, don't download.
:::

## My checklist before hitting Submit

1. Do I walk every page, or only read page 1?
2. Am I counting with `total` or with `data.length`? If I count with `total`, do I need `data` at all?
3. Are the numeric fields in the JSON strings or numbers? Did I wrap them in `Number()`?
4. Does the query string go through `URLSearchParams`? Try a value with a space.
5. Can the entity appear in more than one field? Did I query all of them, and is anything counted twice?
6. What does the function return when nothing matches? A failed lookup makes `data[0]` `undefined`.
7. Did I forget an `await` somewhere? Without it the function returns a `Promise`, not the number.
8. No leftover debug `console.log` if the template writes the result to stdout.

## More practice on the mock

| Problem | Technique |
| --- | --- |
| Which city has the highest total value of `delivered` orders | Walk every page per city, compare |
| Count orders that are not cancelled, using only `total` | Let the server count, pick the right groups |
| Which account received the most money | List the accounts, query `to` for each |
| Number of transfers between two accounts, in either direction | Filter on both fields at once, two queries |

## Was this certificate worth it

For me, yes, in a slightly unexpected way. The algorithm side is light compared to [Problem Solving](/en/blog/hackerrank-problem-solving-certification/). What the test really checks are the small everyday details I usually let a library handle: encoding query strings, data types in JSON, pagination, double counting when merging two sources.

After years of frontend work I'm used to `axios`, React Query, or SDKs with built-in pagination. Strip all that away, leave just `fetch` and a countdown, and you see how easy those details are to get wrong. Now I have one more set of notes to come back to when I need them.
