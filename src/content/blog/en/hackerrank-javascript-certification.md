---
title: "HackerRank JavaScript Certification: 4 Techniques for Basic and Intermediate"
seoTitle: "HackerRank JavaScript Certification: 4 Techniques"
description: "Notes after earning both HackerRank JavaScript certificates (Basic, Intermediate): paginated REST calls, a Map-backed class that throws on bad input, two dependent requests, and fixed slots that get reused. One self-written practice problem per technique, plus a checklist before submitting."
pubDate: 2026-12-05T12:00:00+07:00
category: hackerrank
tags: [javascript, nodejs, hackerrank, certification]
---

:::tldr
- HackerRank has two JavaScript certificates: **Basic** and **Intermediate**. Each test I took had two questions: one that calls a REST API, one that asks for a class. Hidden test cases grade them and compare the output character by character.
- **Basic:** paginated API calls with `async`/`await`, and a `Map`-backed class that throws when input is invalid.
- **Intermediate:** two dependent requests (the second needs a value from the first), and a class that manages a fixed number of slots and reuses freed ones.
- Read the JSON response carefully. A `total` field often already holds the number you need, so you never walk the pages.
- Error messages and output must match the statement **exactly**. One missing period fails a test.
:::

After [three SQL certificates](/en/blog/hackerrank-sql-certification/) and [two Problem Solving ones](/en/blog/hackerrank-problem-solving-certification/), I finished the JavaScript track on HackerRank. Same goal as before: check my fundamentals. JavaScript is what I write every day, but writing it on a timer, with no framework and none of my usual editor help, is a different thing.

I passed both levels:

- [JavaScript (Basic)](https://www.hackerrank.com/certificates/a2b78a189a13)
- [JavaScript (Intermediate)](https://www.hackerrank.com/certificates/5c54a03ba02b)

Like the last two posts, this one **does not copy the test questions** or publish real solutions. I pulled out the four techniques the tests check and wrote my own practice problem for each, with a made-up API and data. The code runs on Node.js 18+ (built-in `fetch`). Every example was run against a mock API.

Pick **TL;DR** above for a quick review. **Advanced** adds parallel fetching, `https.get` for older Node, and a faster data structure for the last problem.

## What the test looks like

You take it in the browser, on a timer. Each question comes with a starter file: code that reads stdin, and a `main()` that calls your code and prints the result. Your job is to write one function or one class.

Unlike Problem Solving, almost nothing here checks algorithm speed. What gets checked:

- Async handling: `await` in every place it belongs, and no `Promise` returned where the statement wants a number.
- Whether you read the JSON shape correctly.
- Whether output and error messages match the exact words, casing and punctuation.

First tip: **don't touch the starter code**. Changing how `main()` prints results is the fastest way to fail every test with correct logic.

## Basic, technique 1: paginated REST calls

The API returns data page by page, one page per request. A response usually looks like this:

```json
{
  "page": 1,
  "per_page": 10,
  "total": 23,
  "total_pages": 3,
  "data": [{ "id": 1, "author": "an", "title": "..." }]
}
```

You don't know the page count up front. You learn `total_pages` after fetching page 1.

Practice problem: `GET /api/articles?page=<n>` returns articles as above. Write a function that counts one author's articles across **all** pages.

```js
const BASE = 'https://api.example.com/api';

async function countArticlesBy(author) {
  let page = 1;
  let totalPages = 1;
  let count = 0;
  while (page <= totalPages) {
    const res = await fetch(`${BASE}/articles?page=${page}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const body = await res.json();
    totalPages = body.total_pages; // learn the real page count from the first response
    count += body.data.filter((a) => a.author === author).length;
    page++;
  }
  return count;
}

await countArticlesBy('binh'); // 8, after 3 requests
```

Starting with `totalPages = 1` makes the loop run at least once, then it updates itself with the real number. No separate request just to ask for the page count.

If the problem asks you to "find one item" instead of "count everything", `return` as soon as you see it. No need to read the remaining pages.

Three mistakes I see a lot here:

- Missing `await` before `res.json()`. Then `body` is a `Promise` and `body.data` is `undefined`.
- Using `forEach` with an `async` callback. `forEach` doesn't wait for the callback, so your function returns before the requests finish. Use `for` or `for...of`.
- The starter function is `async` and `main()` already awaits it. Don't add your own `console.log` inside, or the output is printed twice.

## Basic, technique 2: a Map-backed class that throws

Write a class that manages a set of items with unique keys. It has an add method with a validity rule, a remove method, and a count. Invalid input must **throw** with a fixed message. The test harness catches it and prints `Error: <message>`.

Practice problem: a `Playlist` class. `add(title, seconds)` adds a song; the duration must be greater than 0, otherwise throw `Song duration must be positive`. `remove(title)` returns `true` if something was removed, `false` otherwise. Plus `getSize()` and `getTotalSeconds()`.

```js
class Playlist {
  #songs = new Map(); // title -> seconds

  add(title, seconds) {
    if (seconds <= 0) {
      throw new Error('Song duration must be positive');
    }
    this.#songs.set(title, seconds);
  }

  remove(title) {
    return this.#songs.delete(title); // true if it existed
  }

  getSize() {
    return this.#songs.size;
  }

  getTotalSeconds() {
    let total = 0;
    for (const s of this.#songs.values()) total += s;
    return total;
  }
}

const list = new Playlist();
list.add('Intro', 95);
list.add('Outro', 120);
try {
  list.add('Silence', 0);
} catch (e) {
  console.log(`Error: ${e.message}`); // Error: Song duration must be positive
}
list.getSize();         // 2
list.getTotalSeconds(); // 215
list.remove('Intro');   // true
list.remove('Intro');   // false
```

Why `Map` over an array: keys are unique, and `has`/`get`/`delete` are all `O(1)`. Even better, `Map.prototype.delete` already returns the `true`/`false` the problem wants.

The points you actually lose are in the details:

- **Throw an `Error`, not a string.** With `throw 'Song duration...'`, `e.message` is `undefined` and the output becomes `Error: undefined`.
- **Copy the error message from the statement**, don't retype it. Casing, the trailing period and spaces are all compared.
- **Read the boundary carefully.** "Greater than 0" and "greater than or equal to 0" differ by exactly one test.
- Validate first, mutate after. After a throw, the collection must be unchanged.

## Intermediate, technique 3: two dependent requests

To get B you need an id that's inside the result of A. The second request can't start before the first one finishes. If A finds nothing, return a fixed message and **stop**, without making the second request.

Practice problem: three mock APIs.

- `GET /api/orders?id=<orderId>`: `data` is empty or holds one order with a `customerId`.
- `GET /api/customers?id=<customerId>`: customer info, including `city`.
- `GET /api/tickets?customerId=<customerId>`: the customer's support tickets, paginated, with a `total`.

Return the string `"<city>: <ticket count> tickets"`, or `"Order Not Found"`.

```js
async function getJSON(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

async function getOrderSummary(orderId) {
  const orders = await getJSON(`${BASE}/orders?id=${orderId}`);
  if (orders.data.length === 0) return 'Order Not Found';

  const { customerId } = orders.data[0];
  // Both requests only need customerId, so they can run at the same time.
  const [customers, tickets] = await Promise.all([
    getJSON(`${BASE}/customers?id=${customerId}`),
    getJSON(`${BASE}/tickets?customerId=${customerId}`),
  ]);
  return `${customers.data[0].city}: ${tickets.total} tickets`;
}

await getOrderSummary(7); // "Hue: 37 tickets", 3 requests
await getOrderSummary(8); // "Order Not Found", 1 request
```

The part worth noticing is `tickets.total`. This customer has 37 tickets over 4 pages, and you don't need to read any of them. `total` is already the answer. Write `tickets.data.length` and you get 10 (the tickets on page 1), and a hidden test catches it right away. Before you write a pagination loop, read the response once more and check whether the API already did the math.

Second point: order requests by their dependencies. Anything that needs a previous result gets awaited in sequence. Anything independent goes into `Promise.all`. In the test, running everything sequentially still passes, but in real code this is the difference between a page that loads fast and one that doesn't.

## Intermediate, technique 4: fixed slots that get reused

There are `n` slots numbered from 1. An incoming item takes the **lowest free slot**; if everything is full, report failure. An outgoing item frees its slot, and the next item must reuse that slot instead of going to the end. Plus a method that prints the state of every slot.

Practice problem: a `LockerBank` with `size` lockers. `store(parcelId)` returns the locker number used, or `-1` when full. `pickUp(parcelId)` returns `true`/`false`. `report()` returns lines like `Locker <n>: <parcelId or free>`.

```js
class LockerBank {
  constructor(size) {
    this.lockers = new Array(size).fill(null);
  }

  store(parcelId) {
    const index = this.lockers.indexOf(null); // first free locker
    if (index === -1) return -1;
    this.lockers[index] = parcelId;
    return index + 1; // lockers are numbered from 1
  }

  pickUp(parcelId) {
    const index = this.lockers.indexOf(parcelId);
    if (index === -1) return false;
    this.lockers[index] = null;
    return true;
  }

  report() {
    return this.lockers.map((p, i) => `Locker ${i + 1}: ${p ?? 'free'}`);
  }
}

const bank = new LockerBank(3);
bank.store('P-1');  // 1
bank.store('P-2');  // 2
bank.store('P-3');  // 3
bank.store('P-4');  // -1, full
bank.pickUp('P-2'); // true
bank.store('P-5');  // 2, reuses the freed locker
```

| Operation | Locker 1 | Locker 2 | Locker 3 |
| --- | --- | --- | --- |
| New | free | free | free |
| store P-1, P-2, P-3 | P-1 | P-2 | P-3 |
| store P-4 | P-1 | P-2 | P-3 |
| pickUp P-2 | P-1 | free | P-3 |
| store P-5 | P-1 | **P-5** | P-3 |

A fixed array plus `indexOf(null)` is enough for the test: short code, hard to get wrong. Watch for off-by-one (the array starts at 0, the slots at 1) and for the return value when full or not found. If you use a growing array with `push`/`splice`, later slots shift their numbers and the "reuse the freed slot" test fails.

:::advanced
### Fetch the pages in parallel

The loop in technique 1 fetches pages one after another. With 25 pages that's 25 network waits in a row. Once page 1 tells you `total_pages`, the rest can be fetched at the same time:

```js
async function countArticlesByParallel(author) {
  const getPage = (page) => getJSON(`${BASE}/articles?page=${page}`);
  const first = await getPage(1);
  const rest = await Promise.all(
    Array.from({ length: first.total_pages - 1 }, (_, i) => getPage(i + 2))
  );
  return [first, ...rest]
    .flatMap((body) => body.data)
    .filter((a) => a.author === author).length;
}
```

The trade-off: if you only need to **find** one item, this always downloads every page, even when the match is on page 2. With a real rate-limited API, send requests in small batches instead of all at once. In the test, the sequential loop is enough and easier to read.

### When there is no `fetch`

Some HackerRank starter files include `const https = require('https');` for older Node versions without a global `fetch`. Wrap `https.get` in a `Promise` so you can `await` it:

```js
const https = require('https');

function getJSON(url) {
  return new Promise((resolve, reject) => {
    https
      .get(url, (res) => {
        let raw = '';
        res.on('data', (chunk) => (raw += chunk));
        res.on('end', () => {
          try {
            resolve(JSON.parse(raw));
          } catch (err) {
            reject(err);
          }
        });
      })
      .on('error', reject);
  });
}
```

The rest of the solution stays the same, since it only calls `getJSON`. That's why I always keep the fetch helper separate: changing how the network call works doesn't touch the logic.

### A faster locker bank: min-heap plus Map

`indexOf` is `O(n)` per operation. Fine for a few dozen lockers. With hundreds of thousands of lockers and as many operations, it becomes `O(n²)`. Two changes:

- Keep free locker numbers in a **min-heap**: taking the smallest and returning one are both `O(log n)`.
- Keep a `Map` from `parcelId` to locker number: finding a parcel to pick up becomes `O(1)`.

```js
class MinHeap {
  #a = [];
  get size() {
    return this.#a.length;
  }
  push(x) {
    const a = this.#a;
    a.push(x);
    let i = a.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (a[p] <= a[i]) break;
      [a[p], a[i]] = [a[i], a[p]];
      i = p;
    }
  }
  pop() {
    const a = this.#a;
    const top = a[0];
    const last = a.pop();
    if (a.length > 0) {
      a[0] = last;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1;
        const r = l + 1;
        let m = i;
        if (l < a.length && a[l] < a[m]) m = l;
        if (r < a.length && a[r] < a[m]) m = r;
        if (m === i) break;
        [a[m], a[i]] = [a[i], a[m]];
        i = m;
      }
    }
    return top;
  }
}

class FastLockerBank {
  #free = new MinHeap();
  #where = new Map(); // parcelId -> locker number

  constructor(size) {
    for (let n = 1; n <= size; n++) this.#free.push(n);
  }

  store(parcelId) {
    if (this.#free.size === 0) return -1;
    const n = this.#free.pop();
    this.#where.set(parcelId, n);
    return n;
  }

  pickUp(parcelId) {
    const n = this.#where.get(parcelId);
    if (n === undefined) return false;
    this.#where.delete(parcelId);
    this.#free.push(n);
    return true;
  }
}
```

Same operations as the table above, same results: `1, 2, 3, -1, true, 2`. JavaScript has no built-in heap, so on a timed test I'd only write this if the problem gave a very large `n`. For the real test, the array version is the right call.

### Private `#` fields or the `_` convention

I used `#songs` in `Playlist` because nothing outside should read it. But if the test harness reads a property directly (say `bank.lockers`), a `#` field breaks the test. Read `main()` in the starter file before choosing names.
:::

## My checklist before hitting Submit

1. Every API call and `res.json()` has `await`? The function returns a value, not a pending `Promise`?
2. No `forEach` with an `async` callback.
3. Checked whether the JSON already has a total field (`total`) before counting by hand.
4. Not-found case: return the exact string the statement asks for, and make no further request.
5. Error message copied verbatim from the statement, thrown with `new Error(...)`.
6. Indexes: the array starts at 0, the statement numbers from 1.
7. `main()` untouched, no leftover debug `console.log`.

## More practice

| Variant | Technique |
| --- | --- |
| Find the article title with the most comments across all pages | Pagination, track the max |
| Total order amount for a customer, where amounts are strings like `"$2,050.10"` | Pagination, parse strings to numbers |
| An `Inventory` class with `restock` and `sell` that throws when selling more than in stock | `Map`, throwing |
| Look up an author, then fetch all their articles and return the newest | Dependent request, then pagination |
| A parking lot with two kinds of slots (motorbike, car), each numbered separately | Two free-slot arrays |

## Were these two certificates worth it

Knowledge-wise, these tests are a lot easier than Problem Solving. No hard algorithms, just `async`/`await` and classes written correctly. That's exactly why they showed me the habits a framework hides: a missing `await`, skimming the JSON, retyping an error message instead of copying it.

With SQL, Problem Solving and now JavaScript, I have a set of notes I can come back to whenever I want to review the fundamentals.
