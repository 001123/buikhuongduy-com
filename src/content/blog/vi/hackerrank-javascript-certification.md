---
title: "Chứng chỉ JavaScript HackerRank: 4 kỹ thuật cần nắm cho Basic và Intermediate"
seoTitle: "Chứng chỉ JavaScript HackerRank: 4 kỹ thuật cần nắm"
description: "Ghi chép sau khi đạt hai chứng chỉ JavaScript của HackerRank (Basic, Intermediate): gọi REST API có phân trang, class quản lý dữ liệu và ném lỗi, hai request phụ thuộc nhau, quản lý chỗ trống cố định. Mỗi kỹ thuật một bài luyện tự viết, kèm checklist trước khi nộp."
pubDate: 2026-12-05T12:00:00+07:00
category: hackerrank
tags: [javascript, nodejs, hackerrank, certification]
---

:::tldr
- HackerRank có hai chứng chỉ JavaScript: **Basic** và **Intermediate**. Mỗi bài thi mình gặp có hai câu: một câu gọi REST API, một câu viết class. Chấm tự động bằng test ẩn, so khớp output từng ký tự.
- **Basic:** gọi API có phân trang bằng `async`/`await`, và class dùng `Map` có ném lỗi khi dữ liệu không hợp lệ.
- **Intermediate:** hai request phụ thuộc nhau (request sau cần kết quả request trước), và class quản lý một số chỗ cố định, tái dùng chỗ vừa trống.
- Đọc kỹ JSON trả về. Trường `total` thường đã có sẵn con số bạn cần, khỏi phải duyệt hết các trang.
- Thông báo lỗi và output phải khớp **đúng từng ký tự** với đề. Sai một dấu chấm là trượt test.
:::

Sau [ba chứng chỉ SQL](/blog/hackerrank-sql-certification/) và [hai chứng chỉ Problem Solving](/blog/hackerrank-problem-solving-certification/), mình thi nốt mảng JavaScript của HackerRank. Vẫn với mục đích cũ: tự kiểm tra lại kiến thức nền. JavaScript là ngôn ngữ mình dùng hằng ngày, nhưng viết code trong khung giờ thi, không có framework, không có autocomplete quen tay, lại là chuyện khác.

Mình đạt cả hai cấp:

- [JavaScript (Basic)](https://www.hackerrank.com/certificates/a2b78a189a13)
- [JavaScript (Intermediate)](https://www.hackerrank.com/certificates/5c54a03ba02b)

Giống hai bài trước, bài này **không chép lại đề thi** và không đăng lời giải thật. Mình tách ra bốn kỹ thuật mà bài thi kiểm tra, và tự viết một bài luyện cho mỗi kỹ thuật, với API và dữ liệu tự bịa. Code chạy trên Node.js 18 trở lên (có sẵn `fetch`). Mọi ví dụ đều đã chạy thử với một API giả lập.

Chọn **TL;DR** ở trên nếu chỉ cần ôn nhanh. **Mở rộng** có thêm phần chạy song song, `https.get` cho Node cũ và một cấu trúc dữ liệu nhanh hơn cho bài cuối.

## Bài thi trông như thế nào

Bài thi làm trên trình duyệt, có giới hạn thời gian. Mỗi câu có sẵn một file khung: phần đọc input từ stdin, hàm `main()` gọi code của bạn và in kết quả. Việc của bạn là viết đúng một hàm hoặc một class.

Khác với Problem Solving, ở đây gần như không ai kiểm tra tốc độ thuật toán. Thứ bị kiểm tra là:

- Bạn có xử lý bất đồng bộ đúng không: `await` đủ chỗ, không trả về `Promise` khi đề cần một con số.
- Bạn có đọc đúng cấu trúc JSON không.
- Output và thông báo lỗi có khớp đúng chữ, đúng hoa thường, đúng dấu câu không.

Lời khuyên đầu tiên: **đừng sửa phần khung**. Đổi cách in kết quả trong `main()` là cách nhanh nhất để trượt hết test dù logic đúng.

## Basic, kỹ thuật 1: gọi REST API có phân trang

Dạng bài: API trả dữ liệu theo trang, mỗi lần gọi chỉ được một trang. Phản hồi thường có dạng:

```json
{
  "page": 1,
  "per_page": 10,
  "total": 23,
  "total_pages": 3,
  "data": [{ "id": 1, "author": "an", "title": "..." }]
}
```

Bạn không biết trước có bao nhiêu trang. Gọi trang 1 xong mới biết `total_pages`.

Bài luyện: API `GET /api/articles?page=<n>` trả danh sách bài viết như trên. Viết hàm đếm số bài của một tác giả trên **tất cả** các trang.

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
    totalPages = body.total_pages; // lấy số trang thật từ phản hồi đầu tiên
    count += body.data.filter((a) => a.author === author).length;
    page++;
  }
  return count;
}

await countArticlesBy('binh'); // 8, sau 3 request
```

Mẹo `totalPages = 1` ban đầu giúp vòng lặp chạy ít nhất một lần, rồi tự cập nhật con số thật. Không cần gọi riêng một request chỉ để hỏi số trang.

Nếu đề hỏi "tìm một phần tử" thay vì "đếm tất cả", thêm `return` ngay khi thấy. Không cần đọc các trang còn lại.

Ba lỗi mình hay thấy ở dạng này:

- Quên `await` trước `res.json()`. Khi đó `body` là một `Promise`, và `body.data` là `undefined`.
- Dùng `forEach` với callback `async`. `forEach` không chờ callback, nên hàm trả về trước khi request xong. Dùng `for` hoặc `for...of`.
- Hàm khung là `async` và `main()` đã `await` kết quả. Đừng tự `console.log` thêm trong hàm, output sẽ bị in hai lần.

## Basic, kỹ thuật 2: class dùng Map và ném lỗi

Dạng bài: viết một class quản lý một tập dữ liệu có khóa duy nhất. Có phương thức thêm (kèm điều kiện hợp lệ), xóa, và đếm. Dữ liệu không hợp lệ thì **ném lỗi** với một thông báo cố định. Code kiểm thử sẽ `catch` và in `Error: <message>`.

Bài luyện: class `Playlist`. `add(title, seconds)` thêm bài hát, thời lượng phải lớn hơn 0, nếu không thì ném lỗi `Song duration must be positive`. `remove(title)` trả `true` nếu xóa được, `false` nếu không có. `getSize()` và `getTotalSeconds()`.

```js
class Playlist {
  #songs = new Map(); // tên bài -> số giây

  add(title, seconds) {
    if (seconds <= 0) {
      throw new Error('Song duration must be positive');
    }
    this.#songs.set(title, seconds);
  }

  remove(title) {
    return this.#songs.delete(title); // true nếu bài đó có trong danh sách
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

Vì sao `Map` thay vì mảng: khóa là duy nhất, và `has`/`get`/`delete` đều `O(1)`. Đẹp hơn nữa là `Map.prototype.delete` đã trả về đúng `true`/`false` mà đề cần.

Mấy chỗ mất điểm thật sự nằm ở chi tiết:

- **Ném `Error`, không ném chuỗi.** `throw 'Song duration...'` thì `e.message` là `undefined`, output thành `Error: undefined`.
- **Copy thông báo lỗi từ đề**, đừng gõ lại. Hoa thường, dấu chấm cuối câu, khoảng trắng đều bị so.
- **Đọc kỹ điều kiện biên.** "Lớn hơn 0" và "lớn hơn hoặc bằng 0" khác nhau đúng một test.
- Kiểm tra trước, sửa dữ liệu sau. Ném lỗi xong thì tập dữ liệu phải giữ nguyên.

## Intermediate, kỹ thuật 3: hai request phụ thuộc nhau

Dạng bài: muốn lấy thông tin B thì cần một mã có trong kết quả A. Request thứ hai không thể bắt đầu trước khi request thứ nhất xong. Nếu A không tìm thấy, trả về một chuỗi thông báo cố định và **dừng luôn**, không gọi request thứ hai.

Bài luyện: có ba API giả lập.

- `GET /api/orders?id=<orderId>`: `data` rỗng hoặc chứa một đơn hàng có `customerId`.
- `GET /api/customers?id=<customerId>`: thông tin khách, có `city`.
- `GET /api/tickets?customerId=<customerId>`: các ticket hỗ trợ của khách, có phân trang, có `total`.

Viết hàm trả về chuỗi `"<city>: <số ticket> tickets"`, hoặc `"Order Not Found"`.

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
  // Hai request này chỉ cần customerId nên chạy song song được.
  const [customers, tickets] = await Promise.all([
    getJSON(`${BASE}/customers?id=${customerId}`),
    getJSON(`${BASE}/tickets?customerId=${customerId}`),
  ]);
  return `${customers.data[0].city}: ${tickets.total} tickets`;
}

await getOrderSummary(7); // "Hue: 37 tickets", 3 request
await getOrderSummary(8); // "Order Not Found", chỉ 1 request
```

Điểm đáng chú ý nhất là `tickets.total`. Khách này có 37 ticket chia trên 4 trang, nhưng không cần đọc trang nào cả. `total` đã là con số cần tìm. Nếu bạn viết `tickets.data.length`, kết quả là 10 (số ticket ở trang 1), và test ẩn sẽ bắt ngay. Trước khi viết vòng lặp phân trang, đọc lại phản hồi một lượt xem API đã tính sẵn cho mình chưa.

Điểm thứ hai: sắp xếp request theo phụ thuộc. Cái gì cần kết quả của cái trước thì `await` tuần tự. Cái gì độc lập với nhau thì `Promise.all`. Trong bài thi chạy tuần tự hết vẫn qua, nhưng trong code thật, chỗ này quyết định trang của bạn tải nhanh hay chậm.

## Intermediate, kỹ thuật 4: quản lý chỗ trống cố định

Dạng bài: có `n` chỗ đánh số từ 1. Đồ vào thì lấy **chỗ trống có số nhỏ nhất**, đầy thì báo thất bại. Đồ ra thì giải phóng chỗ đó, và lần sau phải tái dùng chỗ vừa trống thay vì xếp tiếp ở cuối. Kèm một phương thức in trạng thái từng chỗ.

Bài luyện: tủ gửi đồ `LockerBank` có `size` ngăn. `store(parcelId)` trả số ngăn đã dùng, hoặc `-1` nếu đầy. `pickUp(parcelId)` trả `true`/`false`. `report()` trả mảng dòng `Locker <n>: <parcelId hoặc free>`.

```js
class LockerBank {
  constructor(size) {
    this.lockers = new Array(size).fill(null);
  }

  store(parcelId) {
    const index = this.lockers.indexOf(null); // ngăn trống đầu tiên
    if (index === -1) return -1;
    this.lockers[index] = parcelId;
    return index + 1; // ngăn đánh số từ 1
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
bank.store('P-4');  // -1, đã đầy
bank.pickUp('P-2'); // true
bank.store('P-5');  // 2, dùng lại ngăn vừa trống
```

| Thao tác | Ngăn 1 | Ngăn 2 | Ngăn 3 |
| --- | --- | --- | --- |
| Tạo mới | free | free | free |
| store P-1, P-2, P-3 | P-1 | P-2 | P-3 |
| store P-4 | P-1 | P-2 | P-3 |
| pickUp P-2 | P-1 | free | P-3 |
| store P-5 | P-1 | **P-5** | P-3 |

Mảng cố định cộng `indexOf(null)` là đủ cho bài thi: code ngắn, khó sai. Hai chỗ cần để ý là lệch chỉ số (mảng bắt đầu từ 0, đề đánh số từ 1) và giá trị trả về khi đầy hoặc không tìm thấy. Nếu bạn dùng mảng động và `push`/`splice`, các chỗ phía sau sẽ bị dồn số, và test "tái dùng chỗ trống" sẽ trượt.

:::advanced
### Tải các trang song song

Vòng lặp ở kỹ thuật 1 gọi lần lượt từng trang. Với 25 trang, đó là 25 lần chờ mạng nối tiếp. Khi đã biết `total_pages` từ trang 1, các trang còn lại có thể gọi cùng lúc:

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

Đổi lại: nếu chỉ cần **tìm** một phần tử, cách này luôn tải hết mọi trang, kể cả khi kết quả nằm ở trang 2. Với API thật có giới hạn tốc độ, nên chia thành từng đợt vài request một thay vì bắn tất cả một lúc. Còn trong bài thi, vòng lặp tuần tự là đủ và dễ đọc hơn.

### Khi môi trường không có `fetch`

Một số file khung HackerRank viết sẵn `const https = require('https');` cho Node cũ chưa có `fetch` toàn cục. Khi đó bọc `https.get` trong một `Promise` để dùng được với `await`:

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

Phần còn lại của lời giải giữ nguyên, vì nó chỉ gọi `getJSON`. Đây là lý do mình luôn tách hàm lấy dữ liệu ra riêng: đổi cách gọi mạng không đụng tới logic.

### Tủ gửi đồ nhanh hơn: min-heap và Map

`indexOf` là `O(n)` cho mỗi thao tác. Với vài chục ngăn thì không sao. Với hàng trăm nghìn ngăn và hàng trăm nghìn lượt gửi, nó thành `O(n²)`. Hai thay đổi:

- Giữ các số ngăn trống trong một **min-heap**: lấy ngăn nhỏ nhất và trả ngăn về đều `O(log n)`.
- Giữ `Map` từ `parcelId` sang số ngăn: tìm đồ để lấy ra còn `O(1)`.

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
  #where = new Map(); // parcelId -> số ngăn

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

Cùng chuỗi thao tác như bảng ở trên, kết quả giống hệt: `1, 2, 3, -1, true, 2`. JavaScript không có sẵn heap, nên trong giờ thi mình sẽ chỉ viết bản này nếu đề cho `n` rất lớn. Với bài thi thật, bản mảng là lựa chọn đúng.

### Trường private `#` hay quy ước `_`

Mình dùng `#songs` cho `Playlist` vì trường đó không nên bị đọc từ ngoài. Nhưng nếu code kiểm thử của đề truy cập thẳng vào một thuộc tính (ví dụ `bank.lockers`), trường `#` sẽ làm test lỗi. Đọc phần `main()` trong khung trước khi quyết định đặt tên.
:::

## Checklist mình dùng trước khi bấm Submit

1. Mọi lời gọi API và `res.json()` đều có `await`? Hàm trả về giá trị, không phải `Promise` chưa chờ?
2. Không dùng `forEach` với callback `async`.
3. Đã xem JSON trả về có trường tổng (`total`) sẵn chưa, trước khi tự đếm.
4. Trường hợp không tìm thấy: trả đúng chuỗi đề yêu cầu, và không gọi thêm request.
5. Thông báo lỗi copy nguyên văn từ đề, ném bằng `new Error(...)`.
6. Chỉ số: mảng từ 0, đề đánh số từ 1.
7. Không sửa `main()`, không để lại `console.log` gỡ lỗi.

## Tự luyện thêm

| Biến thể | Kỹ thuật |
| --- | --- |
| Tìm tiêu đề bài viết có nhiều bình luận nhất trên mọi trang | Phân trang, giữ giá trị lớn nhất |
| Tổng tiền đơn hàng của một khách, số tiền là chuỗi `"$2,050.10"` | Phân trang, chuyển chuỗi sang số |
| Class `Inventory` với `restock` và `sell`, bán quá tồn kho thì ném lỗi | `Map`, ném lỗi |
| Lấy tên tác giả, rồi lấy tất cả bài của tác giả đó, trả về bài mới nhất | Request phụ thuộc, rồi phân trang |
| Bãi đỗ có hai loại chỗ (xe máy, ô tô), mỗi loại tự đánh số | Hai mảng chỗ trống |

## Hai chứng chỉ này có đáng không

Ở mức kiến thức, hai bài thi này dễ hơn Problem Solving nhiều. Không có thuật toán khó, chỉ cần viết `async`/`await` và class cho đúng. Nhưng chính vì dễ nên mình thấy rõ những thói quen bị framework che đi: quên `await`, đọc lướt JSON, gõ lại thông báo lỗi thay vì copy.

Với chuỗi chứng chỉ SQL, Problem Solving và giờ là JavaScript, mình đã có một bộ ghi chép đủ để ôn lại nền tảng mỗi khi cần.
