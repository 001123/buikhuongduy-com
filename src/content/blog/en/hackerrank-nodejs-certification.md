---
title: "HackerRank Node.js Certification: Routes, Middleware and the Express Bugs That Bite"
seoTitle: "HackerRank Node.js Certification: Basic and Intermediate"
description: "Notes after earning HackerRank's two Node.js certificates (Basic, Intermediate): four Express techniques the test checks, one self-written practice problem each with runnable tests, common bugs and a checklist before submitting."
pubDate: 2026-12-06T10:00:00+07:00
category: hackerrank
tags: [nodejs, express, javascript, hackerrank, certification]
---

:::tldr
- HackerRank has two Node.js certificates: **Basic** and **Intermediate**. Each test I took had two questions. Each question is an Express project with the skeleton in place; you write routes or middleware until the bundled test suite passes.
- **Routes:** read and validate input, return the right status code (`400`, `404`, `200`, `201`, `405`). Specific routes like `/books/stats` must come before dynamic ones like `/books/:id`.
- **Middleware:** normalize input, attach the result to `req`, call `next()` exactly once. To block, `return res...` and do not call `next()`.
- **Middleware factory:** a function that takes a parameter (say, the required role) and returns middleware. `401` when identity is missing, `403` when it is present but not enough.
- **Batch writes to a DB:** use `for...of` with `await` so each record sees the ones before it. `Promise.all` here lets duplicates through.
- Open `package.json` and check the Express version before coding. Express 4 and 5 differ on `req.query` and on errors thrown inside `async` handlers.
:::

After [JavaScript](/en/blog/hackerrank-javascript-certification/) and [REST API](/en/blog/hackerrank-rest-api-certification/), I took HackerRank's two Node.js certificates. The previous two were about calling APIs from the client side. This time I am the one writing the API.

I passed both levels:

- [Node.js (Basic)](https://www.hackerrank.com/certificates/1bc8b6453524)
- [Node.js (Intermediate)](https://www.hackerrank.com/certificates/4dda52d8be24)

Like the earlier posts, this one **does not reproduce the test questions** or publish real solutions. I pulled out four techniques the test checks, then wrote a small Express project of my own (a book list and a reading log) to practice each one. Every result in this post comes from running real tests against that project, on Node.js 22 and Express 5.3. Where Express 4 behaves differently, I ran that too and say so.

Pick **TL;DR** above for a quick review. **Advanced** adds a Sequelize version, the Express 4 vs 5 differences, and how to test time-based logic without waiting.

## What the test looks like

Unlike the JavaScript or REST API certificates, there is no `main()` reading stdin. Each question opens a browser IDE with a full Node.js project: `package.json`, `app.js`, a routes or controllers folder, sometimes models, and a `test` folder with tests already written. There is a terminal to run them, and the command is in the question's instructions.

The code is CommonJS (`require`, `module.exports`). The Basic level is about routes and middleware. Intermediate adds database work through an ORM (Sequelize, SQLite) and authorization middleware.

Your score is the number of passing tests. Tests send HTTP requests to the app and compare status and body, so `404` and `400` are different answers, and so are `"Not Found"` and `{ "error": "Not Found" }`.

Three habits I kept during the test:

- **Read the test file before reading the question closely.** It tells you exactly which URLs get called, which statuses are expected and which module is `require`d (default or named export).
- **Do not rename files, exports or folders.** Tests `require` the paths that are already there.
- **Run the tests after every small change.** Do not write everything first and run at the end.

## Setting up a practice project

Make a new folder, run `npm init -y`, then `npm i express supertest`. The data is a `books.json` file:

```json
[
  { "id": 1, "title": "Refactoring", "minutes": 640, "tags": ["craft"] },
  { "id": 2, "title": "Designing Data-Intensive Applications", "minutes": 1150, "tags": ["backend", "data"] },
  { "id": 3, "title": "Node.js Design Patterns", "minutes": 900, "tags": ["backend", "node"] },
  { "id": 4, "title": "Eloquent JavaScript", "minutes": 520, "tags": ["javascript"] },
  { "id": 5, "title": "You Don't Know JS Yet", "minutes": 300, "tags": ["javascript"] },
  { "id": 6, "title": "Web Performance in Action", "minutes": 410, "tags": ["frontend"] },
  { "id": 7, "title": "The Pragmatic Programmer", "minutes": 480, "tags": ["craft"] }
]
```

`app.js` wires up every route. `paginate.js`, `require-role.js`, `reads.js` and `store.js` are in the sections below.

```js
// app.js
const express = require("express");
const books = require("./books.json");
const { paginate } = require("./paginate");
const { requireRole } = require("./require-role");
const reads = require("./reads");

const app = express();
app.use(express.json());

// /books/stats must come before /books/:id
app.get("/books/stats", (req, res) => {
  const totalMinutes = books.reduce((sum, b) => sum + b.minutes, 0);
  res.json({ count: books.length, totalMinutes });
});

app.get("/books/:id", (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    return res.status(400).json({ error: "id must be an integer" });
  }
  const book = books.find((b) => b.id === id);
  if (!book) return res.sendStatus(404);
  res.json(book);
});

app.get("/books", paginate, (req, res) => {
  const { tag } = req.query;
  const matched = tag ? books.filter((b) => b.tags.includes(tag)) : books;
  const { offset, limit } = req.pagination;
  res.json({ total: matched.length, data: matched.slice(offset, offset + limit) });
});

app.delete("/books/:id", requireRole("admin"), (req, res) => {
  res.sendStatus(204);
});

app.post("/reads", reads.create);
app.get("/reads", reads.list);
app.put("/reads/:id", reads.notAllowed);
app.patch("/reads/:id", reads.notAllowed);
app.delete("/reads/:id", reads.notAllowed);

module.exports = app;
```

`app.js` only exports `app` and never calls `listen`. Tests use `supertest` to call `app` directly, no port needed. HackerRank templates often split things the same way: one file builds the app, another calls `listen`.

Tests use the built-in `node:test` and run with `node --test`. Each section below has its matching test.

## Technique 1: routes, status codes and route order

Practice: `GET /books/:id` returns one book. `400` if `id` is not an integer, `404` if no book matches. Add `GET /books/stats` returning the book count and the total reading minutes.

```js
// app.test.js
const test = require("node:test");
const assert = require("node:assert/strict");
const request = require("supertest");
const app = require("./app");

test("GET /books/:id", async () => {
  assert.equal((await request(app).get("/books/3")).body.title, "Node.js Design Patterns");
  assert.equal((await request(app).get("/books/99")).status, 404);
  assert.equal((await request(app).get("/books/abc")).status, 400);
  assert.deepEqual((await request(app).get("/books/stats")).body, { count: 7, totalMinutes: 4400 });
});
```

Three things I find easy to get wrong here.

**Route order.** Express tries routes in the order they were registered. If `/books/:id` comes first, a request to `/books/stats` matches it with `:id = "stats"`, `Number("stats")` is `NaN`, and you get `400 bad id` instead of the stats. I ran exactly this case: both Express 4 and 5 return `400`. Rule: specific routes first, dynamic routes after.

**`req.params` and `req.query` are always strings.** `books.find((b) => b.id === req.params.id)` never matches because `3 === "3"` is `false`. Convert once at the top of the handler (`Number(...)`), then compare numbers.

**The body type.** `res.json(obj)` sends JSON. `res.send("text")` sends text. `res.sendStatus(404)` sends the status with the body `Not Found`. If the question wants one exact string as the body, use `res.status(404).send("...")`. Do not call `res.send(404)`: Express 4 treats it as a status with a deprecation warning, while Express 5 returns **`200`** with the string `"404"` as the body. I ran both.

## Technique 2: middleware that normalizes the query

Practice: `GET /books` paginates through `?page=` and `?limit=`. Defaults are `page=1`, `limit=10`. `limit` caps at 50. Anything that is not a positive integer is a `400`. This goes into middleware so any route that needs pagination can reuse it.

```js
// paginate.js
const MAX_LIMIT = 50;

function toPositiveInt(value, fallback) {
  if (value === undefined) return fallback;
  const n = Number(value);
  return Number.isInteger(n) && n >= 1 ? n : null;
}

function paginate(req, res, next) {
  const page = toPositiveInt(req.query.page, 1);
  const limit = toPositiveInt(req.query.limit, 10);
  if (page === null || limit === null) {
    return res.status(400).json({ error: "page and limit must be positive integers" });
  }
  const size = Math.min(limit, MAX_LIMIT);
  req.pagination = { page, limit: size, offset: (page - 1) * size };
  next();
}

module.exports = { paginate };
```

```js
test("paginate", async () => {
  let r = await request(app).get("/books?limit=3&page=3");
  assert.deepEqual([r.status, r.body.total, r.body.data.map((b) => b.id)], [200, 7, [7]]);
  r = await request(app).get("/books?tag=javascript");
  assert.deepEqual(r.body.data.map((b) => b.id), [4, 5]);
  // every invalid value must return 400
  for (const q of ["page=0", "page=abc", "limit=2.5", "page=1&page=2", "page="]) {
    assert.equal((await request(app).get(`/books?${q}`)).status, 400, q);
  }
  r = await request(app).get("/books?limit=999");
  assert.equal(r.body.data.length, 7);
});
```

A few details worth noticing:

`?page=1&page=2` turns `req.query.page` into an **array**, `["1", "2"]`. `Number(["1", "2"])` is `NaN`, so it gets blocked. With `parseInt` instead, `parseInt(["1", "2"])` is `1` and it slips through. `?page=` gives an empty string, `Number("")` is `0`, and the `n >= 1` check blocks it too.

The middleware attaches its result to **`req.pagination`** and leaves `req.query` alone. The reason is in the Advanced section: on Express 5, writing to `req.query` has no effect.

Middleware has exactly two exits. Either send a response and **stop** (`return res...`), or call `next()`. Forgetting the `return` is the classic bug:

```js
// wrong: no return, so execution continues to res.send("ok")
app.get("/x", (req, res) => {
  if (!req.query.id) res.status(400).send("need id");
  res.send("ok");
});
```

The client still gets `400`, so a test might still pass. But the log shows `ERR_HTTP_HEADERS_SENT: Cannot set headers after they are sent to the client`, and inside middleware, `next()` would run the next handler too. When that line shows up in the terminal, go look for the missing `return`.

The other common one: the middleware is correct but **never mounted**, or mounted after the route. `app.use(mw)` only affects routes registered after it. When a test says `req.pagination` is `undefined`, check the order in `app.js` before touching the logic.

## Technique 3: a middleware factory for authorization

Practice: only `admin` can delete a book. The role comes in the `x-role` header, with three levels, `viewer < editor < admin`. No header is `401`; a header with too low a level is `403`.

Each route needs a different level, so instead of writing three middlewares, write one function that **takes the level and returns middleware**:

```js
// require-role.js
const ROLE_LEVEL = new Map([
  ["viewer", 1],
  ["editor", 2],
  ["admin", 3],
]);

function requireRole(minRole) {
  const needed = ROLE_LEVEL.get(minRole);
  // a typo in the role name fails at startup, not on the first request
  if (needed === undefined) throw new Error(`Unknown role: ${minRole}`);

  return (req, res, next) => {
    const role = req.get("x-role");
    if (!role) return res.sendStatus(401);
    const level = ROLE_LEVEL.get(role) ?? 0;
    if (level < needed) return res.sendStatus(403);
    next();
  };
}

module.exports = { requireRole };
```

```js
test("requireRole", async () => {
  assert.equal((await request(app).delete("/books/1")).status, 401);
  assert.equal((await request(app).delete("/books/1").set("x-role", "editor")).status, 403);
  assert.equal((await request(app).delete("/books/1").set("x-role", "constructor")).status, 403);
  assert.equal((await request(app).delete("/books/1").set("x-role", "admin")).status, 204);
});
```

When mounting it, remember to **call** the factory: `requireRole("admin")`. With `app.delete("/books/:id", requireRole, ...)`, Express calls `requireRole(req, res, next)`. A plain factory just returns a new middleware and stops; nobody sends a response, and the request hangs until the test times out. The version above validates the role name up front, so it throws `Unknown role: [object Object]` and returns `500`, which is much easier to spot. When a test times out, the middleware mounting is the first place I check.

The test line with `"constructor"` is why I use a `Map` instead of a plain object. With `const ROLE_LEVEL = { viewer: 1, editor: 2, admin: 3 }`:

- `"constructor" in ROLE_LEVEL` is `true`, inherited from `Object.prototype`.
- `ROLE_LEVEL["constructor"]` is the `Object` function. `Object < 3` is `false`, so `level < needed` does not block, and the request goes through.
- Adding `?? 0` does not help, because the value is a function, not `null` or `undefined`.

I ran it: sending `x-role: constructor` to the plain-object version passes the role check. For anything that comes from a request, look it up in a `Map`, or check `Object.hasOwn(ROLE_LEVEL, role)` first.

In a real app the role comes from a verified token; nobody trusts a header the client sets. The practice and the test use a header to keep things short.

## Technique 4: batch writes and blocking duplicates

Practice: `POST /reads` takes an **array** of `{ user, bookId }` (who just opened which book). If the same `user` and `bookId` was already logged in the last 60 seconds (the exact 60-second mark included), skip it. Return `201` with the number of records saved. The log is append-only: `PUT`, `PATCH` and `DELETE` on `/reads/:id` return `405`.

To behave like a real DB, the store below makes every function `async`:

```js
// store.js: a fake DB table; every function is async like a real ORM call
const rows = [];
let nextId = 1;
const clock = { now: () => Date.now() };

async function findRecent(user, bookId, since) {
  return rows.find((r) => r.user === user && r.bookId === bookId && r.at >= since) ?? null;
}
async function insert(user, bookId) {
  const row = { id: nextId++, user, bookId, at: clock.now() };
  rows.push(row);
  return row;
}
async function all() {
  return rows.map((r) => ({ ...r, at: new Date(r.at).toISOString() }));
}
function reset() { rows.length = 0; nextId = 1; }

module.exports = { findRecent, insert, all, reset, clock };
```

```js
// reads.js
const store = require("./store");
const WINDOW_MS = 60_000;

exports.create = async (req, res) => {
  if (!Array.isArray(req.body)) return res.sendStatus(400);
  let logged = 0;
  // sequential: each record must see the ones saved before it
  for (const { user, bookId } of req.body) {
    const since = store.clock.now() - WINDOW_MS;
    const recent = await store.findRecent(user, bookId, since);
    if (recent) continue;
    await store.insert(user, bookId);
    logged++;
  }
  res.status(201).json({ logged });
};

exports.list = async (req, res) => {
  res.json(await store.all());
};

exports.notAllowed = (req, res) => {
  res.set("Allow", "GET, POST").sendStatus(405);
};
```

Send `[{ user: 1, bookId: 3 }, { user: 1, bookId: 3 }, { user: 2, bookId: 3 }]` to an empty DB and you get `{ "logged": 2 }`. The second item duplicates the first one, saved moments earlier in the **same request**.

This is the part of the post I most want to stress. Written on the "parallel is faster" reflex:

```js
// wrong: every check finishes before any insert gets to run
const results = await Promise.all(
  req.body.map(async ({ user, bookId }) => {
    const recent = await store.findRecent(user, bookId, store.clock.now() - WINDOW_MS);
    if (recent) return 0;
    await store.insert(user, bookId);
    return 1;
  }),
);
```

Same input, and this version returns `{ "logged": 3 }`. All three callbacks reach `await findRecent` before any `insert` runs, so all three see an empty table. `forEach` with an `async` callback is worse: it waits for nothing. The response goes out with `logged: 0`, while all three records, the duplicate included, still get inserted in the background afterwards.

When each step depends on the result of the previous one, use `for...of` with `await`. Save `Promise.all` for work that is truly independent.

About `405`: by default Express answers `404` for a method with no route. To get `405`, declare a route for each forbidden method. Per the HTTP spec, a `405` response carries an `Allow` header listing the allowed methods. The question's tests may not check it, but it costs one line.

```js
test("reads window", async (t) => {
  store.reset();
  let now = Date.parse("2026-12-06T10:00:00Z");
  t.mock.method(store.clock, "now", () => now);
  const batch = [
    { user: 1, bookId: 3 },
    { user: 1, bookId: 3 },
    { user: 2, bookId: 3 },
  ];
  let r = await request(app).post("/reads").send(batch);
  assert.deepEqual([r.status, r.body], [201, { logged: 2 }]);
  now += 60_000; // exactly 60 seconds: still inside the window
  r = await request(app).post("/reads").send([{ user: 1, bookId: 3 }]);
  assert.deepEqual(r.body, { logged: 0 });
  now += 1; // 1 ms past the mark: saved
  r = await request(app).post("/reads").send([{ user: 1, bookId: 3 }]);
  assert.deepEqual(r.body, { logged: 1 });
  for (const m of ["put", "patch", "delete"]) {
    const res = await request(app)[m]("/reads/1");
    assert.equal(res.status, 405);
    assert.equal(res.headers.allow, "GET, POST");
  }
  assert.equal((await request(app).get("/reads")).body.length, 3);
});
```

Run `node --test` and all four tests pass.

Whether the boundary counts (`>=` or `>`) is usually stated in words, like "within N seconds". Read that sentence carefully, then write a test right at the boundary like the one above. The wrong comparison is off by exactly one case, and that case is often a hidden test.

:::advanced
### The same logic with Sequelize

Questions with a database usually ship a Sequelize model and an in-memory SQLite. The duplicate check becomes a `where` clause with `Op.gte` (greater than or equal):

```js
const { Sequelize, DataTypes, Op } = require("sequelize");
const sequelize = new Sequelize("sqlite::memory:", { logging: false });

const Read = sequelize.define("Read", {
  user: { type: DataTypes.INTEGER, allowNull: false },
  bookId: { type: DataTypes.INTEGER, allowNull: false },
  at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
}, { timestamps: false });

const WINDOW_MS = 60_000;

async function logReads(items) {
  let logged = 0;
  for (const { user, bookId } of items) {
    const since = new Date(Date.now() - WINDOW_MS);
    // at >= since: the exact boundary counts
    const recent = await Read.findOne({ where: { user, bookId, at: { [Op.gte]: since } } });
    if (recent) continue;
    await Read.create({ user, bookId });
    logged++;
  }
  return logged;
}
```

After `await sequelize.sync()`, calling `logReads` with the same three records returns `2`, and calling it again right away with `{ user: 1, bookId: 3 }` returns `0`. Same structure as the in-memory version; only the storage layer changed. The question's model is usually marked read-only: put the logic in the controller and leave the model alone.

### Where Express 4 and Express 5 behave differently

Express 5 has been the default for `npm i express` since March 2025. Your template may still be on Express 4. I ran the same code on 4.22 and 5.3:

| Case | Express 4 | Express 5 |
| --- | --- | --- |
| `req.query.page = 1`, then read `req.query.page` | `1` | `undefined` (every read of `req.query` re-parses the URL) |
| `req.query = { page: 7 }` | overwrites it | silently ignored |
| `?x[y]=1` | `{ x: { y: "1" } }` | `{ "x[y]": "1" }` |
| `async` handler throws | unhandled rejection, request hangs until timeout | passed to the error handler, returns `500` |
| `res.send(404)` | `404 Not Found`, with a deprecation warning | `200` with body `"404"` |

The first two rows are why the middleware in Technique 2 writes to `req.pagination`. Code that writes to `req.query` works on Express 4, then breaks silently after an upgrade.

The fourth row matters when the template is on Express 4. An `async` handler that calls the DB and throws sends no response at all, and all you see is a test timeout. Wrap it in `try/catch` and call `next(err)`:

```js
app.get("/reads", async (req, res, next) => {
  try {
    res.json(await store.all());
  } catch (err) {
    next(err); // Express 4 does not catch promise rejections
  }
});
```

### Testing time-based logic without waiting

The code reads the time through `store.clock.now()` instead of calling `Date.now()` directly, so a test can swap the clock with `t.mock.method`. Checking the 60-second boundary takes a few milliseconds, with no 60-second `setTimeout`.

`node:test` also has `t.mock.timers` to fake `Date` and `setTimeout`. I went with a separate `clock` because it is more explicit and does not depend on the test runner.

### `for...of` does not stop duplicates across two requests

`for...of` only guarantees ordering **within one request**. Two requests arriving together can both run `findRecent`, both see an empty table, and both insert. The test sends requests one at a time, so it never hits this. In a real system the final guard belongs in the database: a unique constraint (for example on `user`, `bookId` and the timestamp rounded to the window), or a lock inside a transaction. The application-level check is only the first layer.
:::

## The checklist I run before hitting Submit

1. Did I read the test file? Do the URL, method, status, body and export names match it?
2. Do specific routes (`/stats`, `/search`) come before dynamic ones (`/:id`)?
3. Is every value from `req.params` and `req.query` converted before comparing? Did I try a repeated key (`?a=1&a=2`) and an empty string?
4. Does every branch that sends a response `return`? Does the middleware call `next()` exactly once on the valid path?
5. Is the middleware mounted, and before the route that needs it? Is the factory called (`requireRole("admin")`) instead of passed as-is?
6. `401` or `403`, `400` or `404`, `404` or `405`: did I pick what the question asks for?
7. Is every loop with `await` inside a `for...of`, not a `forEach`? Is `Promise.all` used anywhere the steps depend on each other?
8. At the boundary, is the time comparison `>=` or `>`? Is there a test right at the boundary?
9. Express 4 or 5? On 4, do `async` handlers catch errors and call `next(err)`?

## More practice on this project

| Exercise | Technique |
| --- | --- |
| `GET /books/search?q=` matches titles case-insensitively, `400` when `q` is empty | Specific route before `/:id`, input validation |
| Add `?sort=minutes` or `?sort=-minutes` to `paginate`, allowing only whitelisted fields | Normalizing middleware, rejecting unknown values |
| `requireRole` with several roles: `requireAnyRole("editor", "admin")` | Middleware factory |
| `GET /reads/summary` returns read counts per `bookId` | Grouping data in a handler |
| Move `store.js` to Sequelize and keep the same tests | Separating logic from storage |

## Was it worth it

For me, yes. Most of my frontend time, I touch Express through another framework layer, or through code someone else set up. The test made me face the details I usually skip: route order, the `return` before `res.send`, a misplaced `Promise.all`, and Express 4 and 5 handling `req.query` differently.

None of the questions is hard algorithmically. The hard part is that everything must match the tests down to the status code. Which is also what writing an API for other people feels like.
