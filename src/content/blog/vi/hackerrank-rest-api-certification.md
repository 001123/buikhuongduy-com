---
title: "Chứng chỉ REST API HackerRank: phân trang, để server đếm hộ và gộp hai truy vấn"
seoTitle: "Chứng chỉ REST API HackerRank: các kỹ thuật cần nắm"
description: "Ghi chép sau khi đạt chứng chỉ REST API (Intermediate) của HackerRank: ba kỹ thuật gọi API phân trang bằng JavaScript, mỗi kỹ thuật một bài luyện tự viết chạy trên mock API cục bộ, các lỗi hay gặp và checklist trước khi nộp."
pubDate: 2026-12-05T14:00:00+07:00
category: hackerrank
tags: [rest-api, javascript, nodejs, hackerrank, certification]
---

:::tldr
- Chứng chỉ **REST API (Intermediate)** của HackerRank: bài thi mình làm có hai câu. Mỗi câu gọi một JSON API có phân trang bằng `fetch`, rồi trả về một con số. Chấm bằng test ẩn.
- **Phân trang:** gọi trang 1, đọc `total_pages`, lặp đến hết. Chỉ đọc trang 1 là lỗi phổ biến nhất.
- **Để server đếm hộ:** nếu API lọc được theo giá trị chính xác và trả về `total`, đếm bằng `total` thay vì tải hết dữ liệu về.
- **Gộp hai truy vấn:** một thực thể có thể nằm ở hai trường khác nhau (người gửi, người nhận). Truy vấn từng trường rồi gộp, cẩn thận bản ghi khớp cả hai.
- Lỗi vặt hay gặp: số trả về dạng chuỗi (`+` thành nối chuỗi), tự nối query string không mã hóa, cộng `data.length` thay vì đọc `total`.
:::

Sau [ba chứng chỉ SQL](/blog/hackerrank-sql-certification/) và [hai chứng chỉ Problem Solving](/blog/hackerrank-problem-solving-certification/), mình thi thêm chứng chỉ REST API của HackerRank. Vẫn cùng mục đích: tự kiểm tra xem kỹ năng gọi API của mình có chắc như mình nghĩ không, khi không có thư viện và không có Postman bên cạnh.

Kết quả: [REST API (Intermediate)](https://www.hackerrank.com/certificates/7067bc717159).

[Bài về chứng chỉ JavaScript](/blog/hackerrank-javascript-certification/) cũng có một phần gọi API phân trang. Bài này tập trung hẳn vào phía REST: lọc ở server, đếm bằng `total`, gộp hai truy vấn và các lỗi vặt khi tự dựng URL.

Như hai bài trước, bài này **không chép lại đề thi**. Mình tách ra các kỹ thuật bài thi kiểm tra, rồi tự viết bài luyện cho từng kỹ thuật. Để bạn chạy thử được, mình viết một mock API nhỏ chạy cục bộ, dữ liệu là đơn hàng và chuyển khoản tự bịa. Mọi kết quả in trong bài đều lấy từ việc chạy code thật trên mock này.

Chọn **TL;DR** ở trên nếu chỉ cần ôn nhanh. **Mở rộng** có thêm phần tải song song, giới hạn số request đồng thời và thử lại khi lỗi.

## Bài thi trông như thế nào

Làm trên trình duyệt, có giới hạn thời gian. Mình chọn JavaScript (Node.js). Mỗi câu cho mô tả một API công khai trả JSON, định dạng phản hồi, một hàm `async` cần hoàn thành và vài ca mẫu. Template có sẵn phần đọc input và ghi output, bạn chỉ viết thân hàm.

Node.js 18 trở lên có sẵn `fetch`, nên không cần `axios` hay `https.get`. Nếu template của bạn dùng bản Node cũ hơn hoặc gợi ý `https`, vẫn làm được, chỉ dài hơn.

Phản hồi của các API dạng này thường có cấu trúc kiểu:

```json
{
  "page": 1,
  "per_page": 10,
  "total": 41,
  "total_pages": 5,
  "data": [{ "id": 2, "city": "Can Tho", "status": "paid", "total": "255" }]
}
```

Ba trường cần để ý: `total` là tổng số bản ghi khớp trên **mọi trang**, `total_pages` là số trang, `data` chỉ là trang hiện tại. Đề nào cũng xoay quanh ba trường này.

## Dựng mock API để luyện

Lưu file dưới đây thành `mock-api.mjs` rồi chạy `node mock-api.mjs`. Không cần cài gì thêm.

```js
// mock-api.mjs: JSON API nhỏ có phân trang để luyện tập. Chạy: node mock-api.mjs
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
  total: String(10 + rand(491)), // cố ý trả số dưới dạng chuỗi
}));
const accounts = owners.map((owner, i) => ({ owner, number: `AC${100 + i}` }));
const transfers = Array.from({ length: 64 }, (_, i) => {
  const from = pick(accounts).number;
  const to = rand(8) === 0 ? from : pick(accounts).number; // vài giao dịch tự chuyển cho chính mình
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
  // Lọc theo giá trị chính xác của bất kỳ trường nào, so sánh dạng chuỗi.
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

Mock có ba tài nguyên: `/api/orders`, `/api/accounts`, `/api/transfers`. Lọc theo giá trị chính xác của bất kỳ trường nào, ví dụ `/api/orders?city=Hue&status=paid&page=2`. Dữ liệu sinh từ seed cố định nên bạn chạy sẽ ra đúng số như trong bài.

Mọi lời giải bên dưới dùng chung một hàm gọi một trang:

```js
const BASE = "http://localhost:3001/api";

async function getPage(resource, filters, page) {
  const params = new URLSearchParams({ ...filters, page });
  const res = await fetch(`${BASE}/${resource}?${params}`);
  if (!res.ok) throw new Error(`${resource} page ${page}: HTTP ${res.status}`);
  return res.json();
}
```

## Kỹ thuật 1: đi hết các trang

Bài luyện: tính **tổng giá trị** mọi đơn hàng của một thành phố. Với `"Can Tho"`, đáp án là `10388`.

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

`do...while` hợp với dạng này vì lúc đầu chưa biết có bao nhiêu trang. Phải gọi trang 1 thì mới đọc được `total_pages`. Khi không có kết quả nào, mock trả `total_pages: 0`, vòng lặp gọi đúng một lần rồi dừng.

Hai lỗi mình thấy dễ dính nhất ở bài này:

| Viết sai | Kết quả với `"Can Tho"` |
| --- | --- |
| Chỉ đọc trang 1 | `2742` (10 trên 41 đơn) |
| `sum + order.total` (quên `Number`) | `"0255483723262061352661..."` |
| Đúng | `10388` |

Dòng thứ hai là vì `total` trong JSON là chuỗi. `0 + "255"` ra `"0255"`, và từ đó mọi phép `+` đều thành nối chuỗi. Ca mẫu hay có ít dữ liệu nên đôi khi vẫn qua, rồi trượt ở test ẩn. Thói quen của mình: thấy trường số nằm trong dấu nháy là bọc `Number()` ngay khi đọc.

## Kỹ thuật 2: để server đếm hộ

Bài luyện: đếm số đơn hàng **đang mở**, tức trạng thái là `pending`, `paid` hoặc `shipped`. Đáp án `80`.

Cách thẳng tay là tải cả 137 đơn (14 trang) rồi lọc ở client. Nhưng API đã lọc được theo giá trị chính xác, và trường `total` đã đếm sẵn trên mọi trang. Vậy với mỗi trạng thái chỉ cần **một** request, đọc `total`, không đụng tới `data`:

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

Từ 14 request xuống 3, và 3 request đó chạy song song nhờ `Promise.all`.

Cách này đúng khi các nhóm bạn cộng lại **không chồng lên nhau** và **phủ hết** điều kiện cần đếm. Một đơn chỉ có một trạng thái, nên cộng ba `total` không đếm trùng. Nếu điều kiện là "giá trị nằm trong một khoảng" mà trường đó chỉ có ít giá trị khả dĩ, cũng chia nhóm theo từng giá trị như vậy được. Còn khi điều kiện phụ thuộc vào phép tính trên nhiều trường mà API không lọc được, thì đành tải về rồi lọc ở client.

Câu mình tự hỏi mỗi khi đọc đề: **API lọc được gì, và `total` có trả lời luôn câu hỏi không?** Thường đọc kỹ phần mô tả query parameter là thấy gợi ý.

Một lỗi liên quan: dùng `body.data.length` để đếm. Con số đó tối đa bằng `per_page`, không phải tổng số bản ghi.

## Kỹ thuật 3: một thực thể, hai vai trò

Bài luyện: cho tên chủ tài khoản, tính **số dư ròng** từ các giao dịch chuyển khoản: tiền nhận vào trừ tiền chuyển đi. Với `"Minh & Co"`, đáp án `77`.

Có hai chỗ cần xử lý. Thứ nhất, giao dịch lưu số tài khoản, không lưu tên, nên phải tra số tài khoản trước. Thứ hai, một tài khoản có thể nằm ở trường `from` hoặc trường `to`, mà API chỉ lọc từng trường một. Không có kiểu "from = X hoặc to = X". Nên phải gửi hai truy vấn riêng rồi gộp.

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

Bước tra cứu phải xong trước (cần số tài khoản), còn hai nhánh `from` và `to` độc lập nên chạy song song. Mỗi nhánh tự đi hết các trang của nó.

Cái tên `"Minh & Co"` là cố ý. Nếu tự nối chuỗi kiểu `` `${BASE}/accounts?owner=${owner}` ``, dấu `&` cắt query làm đôi và server nhận `owner=Minh `. Kết quả: không tìm thấy tài khoản nào, hàm trả `0`, và không có lỗi nào báo cho bạn biết. `URLSearchParams` mã hóa thành `owner=Minh+%26+Co`. Dấu cách, dấu `&`, chữ có dấu đều được xử lý. Tên giải đấu, tên thành phố hay tên người trong đề thường có dấu cách, nên mình luôn dùng `URLSearchParams` thay vì tự nối.

### Bản ghi khớp cả hai truy vấn

Mock có vài giao dịch tự chuyển cho chính mình (`from` và `to` cùng một tài khoản). Bản ghi đó xuất hiện trong **cả hai** kết quả. Với số dư ròng thì không sao, vì nó được cộng một lần rồi trừ một lần. Nhưng nếu đề hỏi "tổng số tiền đi qua tài khoản", cộng thẳng hai danh sách sẽ đếm trùng.

| Tài khoản `AC101` | Số giao dịch | Tổng tiền |
| --- | --- | --- |
| Chuyển đi (`from`) | 22 | 1892 |
| Nhận vào (`to`) | 21 | 1969 |
| Tự chuyển (có mặt ở cả hai) | 9 | 830 |
| Tổng tiền đi qua, cộng thẳng | 43 | 3861 (sai) |
| Tổng tiền đi qua, bỏ trùng theo `id` | 34 | 3031 |

Bỏ trùng bằng `id`:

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

Trước khi gộp hai truy vấn, mình tự hỏi: có bản ghi nào khớp cả hai không, và nếu có thì đề muốn tính nó mấy lần?

:::advanced
### Tải các trang còn lại song song

`fetchAll` ở trên gọi tuần tự: trang 2 chờ trang 1, trang 3 chờ trang 2. Nhưng sau khi có trang 1, ta đã biết `total_pages`, và các trang còn lại không phụ thuộc nhau:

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

Với 5 trang, thời gian chờ giảm từ khoảng 5 lần độ trễ mạng xuống khoảng 2 lần. `Promise.all` giữ đúng thứ tự kết quả theo thứ tự truyền vào, nên `data` vẫn theo thứ tự trang.

Trong giờ thi, mình vẫn dùng bản tuần tự. Nó dễ đọc, khó sai, và với vài chục trang thì nhanh chậm không đáng kể. Bản song song đáng dùng khi số trang lớn và độ trễ cao.

### Giới hạn số request đồng thời

Bắn 200 request cùng lúc vào một API thật thường bị trả `429 Too Many Requests`. Một pool nhỏ giữ tối đa `limit` request đang chạy:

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

// trang 2..N, tối đa 4 request chạy cùng lúc
const pages = Array.from({ length: totalPages - 1 }, (_, i) => i + 2);
const bodies = await mapWithLimit(pages, 4, (p) => getPage("orders", {}, p));
```

`next++` an toàn ở đây vì JavaScript chạy một luồng: giữa hai lần `await`, không ai khác chen vào đọc `next`.

### Thử lại khi lỗi tạm thời

Với API thật, `429` và `5xx` thường chỉ là tạm thời. Thử lại vài lần, mỗi lần chờ lâu hơn, và đặt timeout để một request treo không giữ cả hàm:

```js
async function fetchJson(url, { retries = 3 } = {}) {
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
    if (res.ok) return res.json();
    const retryable = res.status === 429 || res.status >= 500;
    if (!retryable || attempt >= retries) throw new Error(`HTTP ${res.status}: ${url}`);
    await new Promise((r) => setTimeout(r, 200 * 2 ** attempt)); // chờ 200, 400, 800 ms
  }
}
```

Lỗi `4xx` khác (`400`, `404`) không thử lại, vì gửi lại y nguyên thì vẫn sai. Nếu server gửi header `Retry-After`, nên chờ theo nó thay vì tự đoán.

Bài thi không cần phần này, vì mock API của đề ổn định. Mình để ở đây vì đó là khác biệt lớn nhất giữa code qua bài thi và code chạy với API thật.

### Đếm số request

Một cách nhìn mình hay dùng: độ phức tạp của bài dạng này nằm ở **số request** hơn là số vòng lặp ở client. Gọi `N` là số bản ghi cần đọc và `K` là `per_page`:

| Cách làm | Số request |
| --- | --- |
| Tải hết rồi lọc ở client | `⌈tổng bản ghi / K⌉` |
| Lọc ở server, đi hết trang | `⌈N / K⌉` (ít nhất 1) |
| Lọc ở server, chỉ đọc `total` | 1 cho mỗi nhóm |
| Hai vai trò | thêm 1 lần tra cứu + số trang của mỗi nhánh |

Trước khi code, ước lượng con số này giúp chọn đúng hướng: lọc được ở server thì đừng tải về.
:::

## Checklist mình dùng trước khi bấm Submit

1. Có đi hết các trang không, hay chỉ đọc trang 1?
2. Đếm bằng `total` hay bằng `data.length`? Đếm bằng `total` thì có cần tải `data` không?
3. Trường số trong JSON là chuỗi hay số? Đã bọc `Number()` chưa?
4. Query string đã qua `URLSearchParams` chưa? Thử với một giá trị có dấu cách.
5. Thực thể có thể nằm ở nhiều trường không? Đã truy vấn đủ các trường chưa, và có bản ghi nào bị đếm trùng không?
6. Không có kết quả nào thì hàm trả gì? Tra cứu không thấy thì `data[0]` là `undefined`.
7. Có quên `await` ở đâu không? Quên `await` thì hàm trả về một `Promise`, không phải con số.
8. Không để lại `console.log` gỡ lỗi nếu template ghi kết quả ra stdout.

## Tự luyện thêm trên mock

| Bài | Kỹ thuật |
| --- | --- |
| Thành phố nào có tổng giá trị đơn `delivered` cao nhất | Đi hết trang cho từng thành phố, so sánh |
| Đếm đơn chưa bị hủy, chỉ dùng `total` | Server đếm hộ, chọn nhóm cho đúng |
| Tài khoản nào nhận tiền nhiều nhất | Tra danh sách tài khoản, truy vấn `to` cho từng cái |
| Số giao dịch giữa hai tài khoản bất kỳ, theo cả hai chiều | Lọc hai trường cùng lúc, hai truy vấn |

## Chứng chỉ này có đáng không

Với mình thì có, theo một cách hơi bất ngờ. Phần thuật toán rất nhẹ so với [Problem Solving](/blog/hackerrank-problem-solving-certification/). Cái bài thi thật sự kiểm tra là các chi tiết nhỏ hằng ngày mình vẫn để thư viện lo hộ: mã hóa query string, kiểu dữ liệu trong JSON, phân trang, đếm trùng khi gộp hai nguồn.

Làm frontend lâu, mình quen với `axios`, React Query hay SDK có sẵn phân trang. Bỏ hết đi, chỉ còn `fetch` và một cái đồng hồ đếm ngược, mới thấy mấy chi tiết đó dễ sai cỡ nào. Giờ thì mình đã có thêm một bộ ghi chép để ôn lại khi cần.
