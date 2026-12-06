---
title: "Chứng chỉ Node.js HackerRank: route, middleware và những lỗi Express hay gặp"
seoTitle: "Chứng chỉ Node.js HackerRank: Basic và Intermediate"
description: "Ghi chép sau khi đạt hai chứng chỉ Node.js của HackerRank (Basic, Intermediate): bốn kỹ thuật Express mà bài thi kiểm tra, mỗi kỹ thuật một bài luyện tự viết có test chạy được, các lỗi hay gặp và checklist trước khi nộp."
pubDate: 2026-12-06T10:00:00+07:00
category: hackerrank
tags: [nodejs, express, javascript, hackerrank, certification]
---

:::tldr
- HackerRank có hai chứng chỉ Node.js: **Basic** và **Intermediate**. Mỗi bài thi mình làm có hai câu. Mỗi câu là một project Express có sẵn khung, bạn viết route hoặc middleware cho tới khi bộ test có sẵn chạy qua hết.
- **Route:** đọc và kiểm tra input, trả đúng status code (`400`, `404`, `200`, `201`, `405`). Route cụ thể như `/books/stats` phải đứng trước route động `/books/:id`.
- **Middleware:** chuẩn hóa input rồi gắn kết quả vào `req`, gọi `next()` đúng một lần. Muốn chặn thì `return res...` và không gọi `next()`.
- **Middleware factory:** hàm nhận tham số (ví dụ quyền cần có) và trả về middleware. `401` khi thiếu danh tính, `403` khi có danh tính nhưng không đủ quyền.
- **Ghi theo lô vào DB:** dùng `for...of` với `await` để từng bản ghi thấy được bản ghi trước. `Promise.all` ở đây làm lọt bản ghi trùng.
- Mở `package.json` xem bản Express trước khi code. Express 4 và 5 khác nhau ở `req.query` và cách xử lý lỗi trong hàm `async`.
:::

Sau [JavaScript](/blog/hackerrank-javascript-certification/) và [REST API](/blog/hackerrank-rest-api-certification/), mình thi tiếp hai chứng chỉ Node.js của HackerRank. Hai bài trước là gọi API từ phía client. Lần này ngược lại: mình là người viết API.

Mình đạt cả hai cấp:

- [Node.js (Basic)](https://www.hackerrank.com/certificates/1bc8b6453524)
- [Node.js (Intermediate)](https://www.hackerrank.com/certificates/4dda52d8be24)

Như các bài trước, bài này **không chép lại đề thi** và không đăng lời giải thật. Mình tách ra bốn kỹ thuật bài thi kiểm tra, rồi tự viết một project Express nhỏ (danh sách sách và nhật ký đọc) để luyện từng kỹ thuật. Mọi kết quả trong bài đều lấy từ việc chạy test thật trên project này, với Node.js 22 và Express 5.3. Những chỗ Express 4 chạy khác, mình cũng đã chạy thử và ghi rõ.

Chọn **TL;DR** ở trên nếu chỉ cần ôn nhanh. **Mở rộng** có bản Sequelize, khác biệt Express 4 và 5, và cách test logic thời gian mà không phải ngồi chờ.

## Bài thi trông như thế nào

Khác hẳn chứng chỉ JavaScript hay REST API, ở đây không có hàm `main()` đọc stdin. Mỗi câu mở ra một IDE trên trình duyệt với một project Node.js hoàn chỉnh: `package.json`, `app.js`, thư mục route hoặc controller, có khi thêm model, và một thư mục `test` chứa bộ test đã viết sẵn. Có terminal để chạy test, lệnh chạy nằm trong phần hướng dẫn của đề.

Code dùng CommonJS (`require`, `module.exports`). Câu ở cấp Basic xoay quanh route và middleware. Cấp Intermediate thêm phần làm việc với database qua ORM (Sequelize, SQLite) và middleware phân quyền.

Điểm tính theo số test qua. Test gọi HTTP vào app rồi so status code và body, nên `404` với `400` là hai kết quả khác nhau, `"Not Found"` với `{ "error": "Not Found" }` cũng vậy.

Ba thói quen mình giữ trong lúc thi:

- **Đọc file test trước khi đọc kỹ đề.** Test cho biết chính xác URL nào được gọi, status nào được mong đợi và module nào được `require` (default export hay named export).
- **Không đổi tên file, tên export, cấu trúc thư mục.** Test `require` đúng đường dẫn có sẵn.
- **Chạy test sau mỗi thay đổi nhỏ.** Đừng viết hết rồi mới chạy.

## Dựng project để luyện

Tạo thư mục mới, chạy `npm init -y`, rồi `npm i express supertest`. Dữ liệu là một file `books.json`:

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

`app.js` gom mọi route lại. Các file `paginate.js`, `require-role.js`, `reads.js` và `store.js` có ở từng phần bên dưới.

```js
// app.js
const express = require("express");
const books = require("./books.json");
const { paginate } = require("./paginate");
const { requireRole } = require("./require-role");
const reads = require("./reads");

const app = express();
app.use(express.json());

// /books/stats phải đứng trước /books/:id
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

`app.js` chỉ export `app`, không gọi `listen`. Test dùng `supertest` gọi thẳng vào `app`, không cần mở cổng. Template của HackerRank cũng hay tách kiểu này: một file tạo app, một file khác gọi `listen`.

Test viết bằng `node:test` có sẵn trong Node, chạy bằng `node --test`. Mỗi phần bên dưới có đoạn test tương ứng.

## Kỹ thuật 1: route, status code và thứ tự route

Bài luyện: `GET /books/:id` trả về một cuốn sách. `id` không phải số nguyên thì `400`, không tìm thấy thì `404`. Thêm `GET /books/stats` trả tổng số sách và tổng số phút đọc.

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

Ba điều mình thấy dễ sai ở dạng này.

**Thứ tự route.** Express thử các route theo thứ tự đăng ký. Nếu `/books/:id` đứng trước, request `/books/stats` khớp luôn với `:id = "stats"`, `Number("stats")` ra `NaN`, và bạn nhận `400 bad id` thay vì số liệu thống kê. Mình đã chạy thử đúng trường hợp này, cả Express 4 lẫn 5 đều cho `400`. Quy tắc: route cụ thể trước, route động sau.

**`req.params` và `req.query` luôn là chuỗi.** `books.find((b) => b.id === req.params.id)` không bao giờ tìm thấy vì `3 === "3"` là `false`. Chuyển kiểu một lần ở đầu handler (`Number(...)`), rồi so sánh với số.

**Kiểu body trả về.** `res.json(obj)` gửi JSON. `res.send("text")` gửi text. `res.sendStatus(404)` gửi status kèm body là chữ `Not Found`. Nếu đề muốn body đúng một chuỗi cụ thể, dùng `res.status(404).send("...")`. Đừng gọi `res.send(404)`: Express 4 hiểu đó là status nhưng báo deprecated, còn Express 5 trả **`200`** với body là chuỗi `"404"`. Mình đã chạy thử cả hai.

## Kỹ thuật 2: middleware chuẩn hóa query

Bài luyện: `GET /books` có phân trang qua `?page=` và `?limit=`. Mặc định `page=1`, `limit=10`. `limit` tối đa 50. Giá trị không phải số nguyên dương thì `400`. Logic này viết thành middleware để route nào cần phân trang cũng dùng lại được.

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
  // các giá trị không hợp lệ đều phải trả 400
  for (const q of ["page=0", "page=abc", "limit=2.5", "page=1&page=2", "page="]) {
    assert.equal((await request(app).get(`/books?${q}`)).status, 400, q);
  }
  r = await request(app).get("/books?limit=999");
  assert.equal(r.body.data.length, 7);
});
```

Vài chỗ đáng để ý:

`?page=1&page=2` làm `req.query.page` thành **mảng** `["1", "2"]`. `Number(["1", "2"])` ra `NaN`, nên bị chặn đúng. Nếu bạn dùng `parseInt`, `parseInt(["1", "2"])` ra `1` và lọt qua. `?page=` cho chuỗi rỗng, `Number("")` ra `0`, cũng bị chặn nhờ điều kiện `n >= 1`.

Middleware gắn kết quả vào **`req.pagination`**, không ghi đè `req.query`. Lý do nằm ở phần Mở rộng: trên Express 5, ghi vào `req.query` không có tác dụng.

Middleware có đúng hai lối ra. Hoặc gửi response và **dừng** (`return res...`), hoặc gọi `next()`. Quên `return` là lỗi kinh điển:

```js
// sai: thiếu return, code chạy tiếp xuống res.send("ok")
app.get("/x", (req, res) => {
  if (!req.query.id) res.status(400).send("need id");
  res.send("ok");
});
```

Client vẫn nhận `400`, nên test có thể vẫn qua. Nhưng log báo `ERR_HTTP_HEADERS_SENT: Cannot set headers after they are sent to the client`, và trong middleware thì `next()` sẽ chạy tiếp tới handler sau. Thấy dòng lỗi này trong terminal là đi tìm chỗ thiếu `return`.

Lỗi còn lại hay gặp: middleware viết đúng nhưng **không được gắn**, hoặc gắn sau route. `app.use(mw)` chỉ có tác dụng với route đăng ký sau nó. Khi test báo `req.pagination` là `undefined`, kiểm tra thứ tự trong `app.js` trước khi sửa logic.

## Kỹ thuật 3: middleware factory để phân quyền

Bài luyện: chỉ `admin` được xóa sách. Vai trò gửi qua header `x-role`, có ba cấp `viewer < editor < admin`. Không có header thì `401`, có nhưng không đủ cấp thì `403`.

Mỗi route cần một mức quyền khác nhau, nên thay vì viết ba middleware, viết một hàm **nhận mức quyền và trả về middleware**:

```js
// require-role.js
const ROLE_LEVEL = new Map([
  ["viewer", 1],
  ["editor", 2],
  ["admin", 3],
]);

function requireRole(minRole) {
  const needed = ROLE_LEVEL.get(minRole);
  // gõ sai tên quyền thì báo lỗi ngay lúc khởi động, không đợi tới lúc có request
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

Khi gắn vào route, nhớ **gọi** factory: `requireRole("admin")`. Viết `app.delete("/books/:id", requireRole, ...)` thì Express sẽ gọi `requireRole(req, res, next)`. Một factory bình thường sẽ trả về middleware mới rồi thôi, không ai gửi response, và request treo tới khi test báo timeout. Bản ở trên kiểm tra tên quyền ngay đầu hàm nên ném lỗi `Unknown role: [object Object]` và trả `500`, dễ nhận ra hơn nhiều. Gặp test timeout, mình kiểm tra chỗ gắn middleware đầu tiên.

Dòng test với `"constructor"` là lý do mình dùng `Map` thay vì object thường. Nếu viết `const ROLE_LEVEL = { viewer: 1, editor: 2, admin: 3 }`:

- `"constructor" in ROLE_LEVEL` là `true`, vì thuộc tính này kế thừa từ `Object.prototype`.
- `ROLE_LEVEL["constructor"]` là hàm `Object`. `Object < 3` ra `false`, nên điều kiện `level < needed` không chặn, và request đi tiếp.
- Thêm `?? 0` cũng không cứu, vì giá trị đó là một hàm, không phải `null` hay `undefined`.

Mình đã chạy thử: gửi header `x-role: constructor` vào bản dùng object là qua được kiểm tra quyền. Với dữ liệu lấy từ request, tra bằng `Map` hoặc kiểm tra `Object.hasOwn(ROLE_LEVEL, role)` trước.

Trong một app thật, vai trò lấy từ token đã xác thực chứ không ai tin header do client tự gửi. Bài luyện và bài thi chỉ dùng header cho gọn.

## Kỹ thuật 4: ghi theo lô và chặn bản ghi trùng

Bài luyện: `POST /reads` nhận một **mảng** `{ user, bookId }` (ghi nhận ai vừa mở cuốn sách nào). Nếu cùng `user` và `bookId` đã được ghi trong 60 giây gần nhất (tính cả đúng mốc 60 giây) thì bỏ qua. Trả `201` với số bản ghi đã lưu. Nhật ký không được sửa hay xóa: `PUT`, `PATCH`, `DELETE` trên `/reads/:id` trả `405`.

Để giống một DB thật, kho dữ liệu dưới đây làm mọi hàm `async`:

```js
// store.js: giả lập một bảng trong DB, mọi hàm đều async như khi gọi ORM thật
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
  // xử lý tuần tự: bản ghi sau phải thấy được bản ghi trước vừa lưu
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

Gửi `[{ user: 1, bookId: 3 }, { user: 1, bookId: 3 }, { user: 2, bookId: 3 }]` vào DB rỗng, kết quả là `{ "logged": 2 }`. Bản thứ hai trùng với bản thứ nhất vừa lưu trong **cùng request**.

Đây là chỗ mình muốn nhấn mạnh nhất của bài. Viết theo phản xạ "song song cho nhanh":

```js
// sai: mọi lượt kiểm tra chạy xong trước khi lượt insert nào kịp chạy
const results = await Promise.all(
  req.body.map(async ({ user, bookId }) => {
    const recent = await store.findRecent(user, bookId, store.clock.now() - WINDOW_MS);
    if (recent) return 0;
    await store.insert(user, bookId);
    return 1;
  }),
);
```

Với cùng input, bản này trả `{ "logged": 3 }`. Ba callback đều chạy tới `await findRecent` trước khi có `insert` nào, nên cả ba đều thấy bảng trống. `forEach` với callback `async` còn tệ hơn: nó không chờ gì cả. Response gửi đi với `logged: 0`, trong khi cả ba bản ghi, kể cả bản trùng, vẫn được insert ngầm sau đó.

Khi mỗi bước phụ thuộc kết quả bước trước, dùng `for...of` với `await`. `Promise.all` chỉ dành cho việc thật sự độc lập.

Về `405`: Express mặc định trả `404` cho method không có route. Muốn `405` thì phải khai báo route cho từng method bị cấm. Theo chuẩn HTTP, response `405` kèm header `Allow` liệt kê method được phép. Test của đề có thể không kiểm tra header này, nhưng thêm vào chỉ mất một dòng.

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
  now += 60_000; // đúng mốc 60 giây: vẫn nằm trong cửa sổ
  r = await request(app).post("/reads").send([{ user: 1, bookId: 3 }]);
  assert.deepEqual(r.body, { logged: 0 });
  now += 1; // qua mốc 1 ms: được lưu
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

Chạy `node --test`, cả bốn test đều qua.

Chuyện "tính cả đúng mốc" (`>=` hay `>`) là thứ đề thường nói bằng lời, ví dụ "trong vòng N giây". Đọc kỹ câu đó, rồi viết một test đúng ở biên như trên. Sai dấu so sánh chỉ lệch đúng một ca, và đó thường là ca test ẩn.

:::advanced
### Cùng logic với Sequelize

Câu có database thường cho sẵn model Sequelize và SQLite chạy trong bộ nhớ. Phần chặn trùng chuyển thành điều kiện `where` với toán tử `Op.gte` (lớn hơn hoặc bằng):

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
    // at >= since: tính cả đúng mốc
    const recent = await Read.findOne({ where: { user, bookId, at: { [Op.gte]: since } } });
    if (recent) continue;
    await Read.create({ user, bookId });
    logged++;
  }
  return logged;
}
```

Sau `await sequelize.sync()`, gọi `logReads` với ba bản ghi như trên trả `2`, gọi lại ngay với `{ user: 1, bookId: 3 }` trả `0`. Cấu trúc y hệt bản trong bộ nhớ, chỉ đổi lớp lưu trữ. Model của đề thường được đánh dấu chỉ đọc: viết logic trong controller, đừng sửa model.

### Express 4 và Express 5 chạy khác nhau ở đâu

Express 5 là bản mặc định khi `npm i express` từ tháng 3/2025. Template của bạn có thể vẫn dùng Express 4. Mình chạy cùng một đoạn code trên cả 4.22 và 5.3:

| Tình huống | Express 4 | Express 5 |
| --- | --- | --- |
| `req.query.page = 1` rồi đọc lại `req.query.page` | `1` | `undefined` (mỗi lần đọc `req.query` là parse lại từ URL) |
| `req.query = { page: 7 }` | ghi đè được | bị bỏ qua, không báo lỗi |
| `?x[y]=1` | `{ x: { y: "1" } }` | `{ "x[y]": "1" }` |
| Hàm `async` ném lỗi | promise bị reject không ai xử lý, request treo tới timeout | tự chuyển cho error handler, trả `500` |
| `res.send(404)` | `404 Not Found`, kèm cảnh báo deprecated | `200` với body `"404"` |

Hai dòng đầu là lý do middleware ở Kỹ thuật 2 ghi vào `req.pagination`. Code ghi vào `req.query` chạy đúng trên Express 4 rồi im lặng hỏng khi nâng cấp.

Dòng thứ tư quan trọng khi làm bài trên Express 4. Handler `async` gọi DB mà ném lỗi thì không có response nào được gửi, và thứ bạn thấy chỉ là test timeout. Bọc `try/catch` rồi gọi `next(err)`:

```js
app.get("/reads", async (req, res, next) => {
  try {
    res.json(await store.all());
  } catch (err) {
    next(err); // Express 4 không tự bắt lỗi của promise
  }
});
```

### Test logic thời gian mà không phải chờ

Code đọc giờ qua `store.clock.now()` thay vì gọi thẳng `Date.now()`, nên test thay được đồng hồ bằng `t.mock.method`. Kiểm tra mốc 60 giây chỉ mất vài mili giây, không cần `setTimeout` 60 giây.

`node:test` còn có `t.mock.timers` để giả lập `Date` và `setTimeout`. Mình chọn tách `clock` ra vì nó rõ ràng hơn, và không phụ thuộc test runner.

### Vòng `for...of` chưa chặn được trùng giữa hai request

`for...of` chỉ đảm bảo thứ tự **trong một request**. Hai request gửi cùng lúc vẫn có thể cùng chạy `findRecent`, cùng thấy bảng trống, rồi cùng insert. Bài thi gửi request tuần tự nên không gặp. Ở hệ thống thật, chỗ chặn cuối cùng phải nằm ở database: một ràng buộc unique (ví dụ trên `user`, `bookId` và mốc thời gian đã làm tròn theo cửa sổ), hoặc khóa trong transaction. Kiểm tra ở tầng ứng dụng chỉ là lớp đầu tiên.
:::

## Checklist mình dùng trước khi bấm Submit

1. Đã đọc file test chưa? URL, method, status, body và tên export có khớp test không?
2. Route cụ thể (`/stats`, `/search`) đã đứng trước route động (`/:id`) chưa?
3. Mọi giá trị từ `req.params` và `req.query` đã chuyển kiểu trước khi so sánh chưa? Đã thử với giá trị lặp (`?a=1&a=2`) và chuỗi rỗng chưa?
4. Mỗi nhánh gửi response đều có `return`? Middleware gọi `next()` đúng một lần ở nhánh hợp lệ?
5. Middleware đã được gắn, và gắn trước route cần nó? Factory đã được gọi (`requireRole("admin")`) chứ không truyền nguyên hàm?
6. `401` hay `403`, `400` hay `404`, `404` hay `405`: đã chọn đúng theo đề chưa?
7. Vòng lặp có `await` bên trong là `for...of`, không phải `forEach`? Có chỗ nào dùng `Promise.all` cho các bước phụ thuộc nhau không?
8. So sánh thời gian ở biên là `>=` hay `>`? Có test cho đúng mốc biên không?
9. Express 4 hay 5? Nếu là 4, handler `async` đã bắt lỗi và gọi `next(err)` chưa?

## Tự luyện thêm trên project này

| Bài | Kỹ thuật |
| --- | --- |
| `GET /books/search?q=` tìm theo tiêu đề, không phân biệt hoa thường, `400` khi `q` rỗng | Route cụ thể đứng trước `/:id`, kiểm tra input |
| Thêm `?sort=minutes` hoặc `?sort=-minutes` vào `paginate`, chỉ nhận trường có trong danh sách cho phép | Middleware chuẩn hóa, chặn giá trị lạ |
| `requireRole` nhận nhiều vai trò: `requireAnyRole("editor", "admin")` | Middleware factory |
| `GET /reads/summary` trả số lượt đọc theo từng `bookId` | Gom nhóm dữ liệu trong handler |
| Đổi `store.js` sang Sequelize, giữ nguyên bộ test | Tách logic khỏi lớp lưu trữ |

## Chứng chỉ này có đáng không

Với mình thì có. Phần lớn thời gian làm frontend, mình chạm vào Express qua một lớp framework khác, hoặc qua code người khác đã dựng sẵn. Bài thi buộc mình đối diện với những chi tiết thường bỏ qua: thứ tự route, `return` trước `res.send`, `Promise.all` đặt sai chỗ, và chuyện Express 4 với 5 xử lý `req.query` khác nhau.

Không câu nào khó về thuật toán. Cái khó là mọi thứ phải khớp test đến từng status code. Đó cũng là cảm giác khi viết API cho người khác gọi.
