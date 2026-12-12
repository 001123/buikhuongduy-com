---
title: "Cấu trúc dữ liệu trong TypeScript: tự cài đặt từ mảng tới trie"
seoTitle: "Cấu trúc dữ liệu trong TypeScript: cài đặt và khi nào dùng"
description: "Đi sâu vào cấu trúc dữ liệu bằng TypeScript: mảng trong V8, LRU cache, monotonic stack, deque vòng, tự viết hash table, BST, priority queue và Dijkstra, topological sort, Union-Find, trie. Kèm bảng độ phức tạp và cách chọn cấu trúc theo thao tác cần làm."
pubDate: 2026-12-06T12:00:00+07:00
category: dsa
tags: [dsa, data-structures, typescript, javascript, algorithms]
---

:::tldr
- Mảng JavaScript trong V8 có "elements kind". Mảng **packed** chỉ chứa một kiểu (ví dụ toàn số nguyên nhỏ) là đường nhanh nhất. Tạo lỗ hổng (`new Array(n)`, gán `arr[1000]`) làm mảng thành **holey**, và không quay lại được.
- `Map` giữ thứ tự chèn, nên một LRU cache chỉ cần `delete` rồi `set` lại. Ở ngôn ngữ khác, LRU là doubly linked list ghép với hash table.
- **Monotonic stack** giải "phần tử lớn hơn kế tiếp" trong `O(n)`. **Deque** dùng mảng vòng (ring buffer) cho thêm/bớt hai đầu `O(1)`, thay cho `shift()` vốn là `O(n)`.
- Hash table tự viết: hàm băm, bucket, **load factor** 0,75 và resize. Dùng `Map` thay object khi key do người dùng nhập vào.
- BST thường lệch thành danh sách khi chèn dữ liệu đã sắp xếp. JavaScript không có TreeMap, nên với dữ liệu vừa phải mình dùng mảng đã sắp xếp cộng binary search.
- **Priority queue** generic chạy được Dijkstra. **Sắp xếp topo** (Kahn) cho thứ tự build. **Union-Find** gom nhóm gần như `O(1)`. **Trie** cho tìm theo tiền tố (autocomplete, router).
:::

Bài [Căn bản DSA](/blog/dsa-fundamentals/) mình viết trước đó đi qua Big-O, các cấu trúc dữ liệu cốt lõi và năm mẫu tư duy. Bài đó trả lời câu "cái này là gì". Bài này đi tiếp: **tự cài đặt** từng cấu trúc bằng TypeScript, xem JavaScript engine thật sự làm gì bên dưới, và mỗi cấu trúc xuất hiện ở đâu trong code mình viết hằng ngày.

Mọi đoạn code đều đã chạy thử trên Node 22. Nếu bạn chưa quen Big-O, đọc bài kia trước sẽ dễ hơn. Muốn đọc thêm Bloom filter và vài chi tiết về hiệu năng thì chọn **Mở rộng**.

## Mảng: V8 lén phân loại mảng của bạn

Trên giấy, mảng là các ô liền nhau, đọc `arr[i]` mất `O(1)`. Mảng JavaScript thì linh hoạt hơn nhiều: chứa lẫn số và string, có lỗ hổng, dài bao nhiêu cũng được. Để vẫn chạy nhanh, V8 gắn cho mỗi mảng một **elements kind** và chọn cách lưu theo đó.

Mình kiểm tra bằng `%DebugPrint` (cần cờ `--allow-natives-syntax`):

```js
// chạy: node --allow-natives-syntax kinds.js
const a = [1, 2, 3];          // PACKED_SMI_ELEMENTS  (số nguyên nhỏ, không lỗ)
a.push(4.5);                  // PACKED_DOUBLE_ELEMENTS
a.push("x");                  // PACKED_ELEMENTS      (kiểu bất kỳ)

const b = [1, 2, 3];
b[10] = 4;                    // HOLEY_SMI_ELEMENTS   (ô 3..9 bị bỏ trống)

const c = new Array(3).fill(0); // HOLEY_SMI_ELEMENTS, fill rồi vẫn là holey
const d = Array.from({ length: 3 }, () => 0); // PACKED_SMI_ELEMENTS

const e = [];
e[100000] = 1;                // DICTIONARY_ELEMENTS  (thành hash table)
```

Hai điều mình rút ra:

1. Chuyển đổi chỉ đi **một chiều**: SMI sang DOUBLE sang ELEMENTS, PACKED sang HOLEY. Một mảng đã holey thì `fill` hay gán đủ ô cũng không về packed được. Mảng holey phải kiểm tra thêm prototype chain mỗi lần đọc ô trống, nên chậm hơn một chút.
2. Gán một chỉ số quá xa làm mảng thành **dictionary**, tức là một hash table trá hình. Lúc này `arr[i]` không còn là phép tính địa chỉ đơn giản nữa.

Chênh lệch giữa packed và holey thường nhỏ, đừng tối ưu sớm. Nhưng thói quen tốt thì không tốn gì: tạo mảng bằng `Array.from` hoặc `push` dần, không để lỗ, không trộn kiểu. Với dữ liệu số lớn (pixel, tọa độ, ma trận), dùng **typed array** như `Float64Array`, `Int32Array`: bộ nhớ liền kề thật sự, mỗi phần tử đúng 8 hoặc 4 byte.

## Linked list (danh sách liên kết): nhân vật chính của LRU cache

Linked list ít khi đứng một mình trong code JavaScript. Nó hay xuất hiện làm "xương sống" cho cấu trúc khác. Ví dụ quen thuộc nhất là **LRU cache** (Least Recently Used): cache có giới hạn, đầy thì bỏ phần tử lâu nhất không ai dùng.

Yêu cầu là `get` và `set` đều `O(1)`. Cách kinh điển:

- Một **hash table** để tìm nút theo key trong `O(1)`.
- Một **doubly linked list** xếp nút theo thời gian dùng. Dùng tới nút nào thì gỡ nó ra và gắn lên đầu, cũng `O(1)` vì có sẵn con trỏ `prev` và `next`. Cần bỏ bớt thì cắt nút ở đuôi.

Trong JavaScript có một đường tắt. Đặc tả yêu cầu `Map` duyệt theo **thứ tự chèn**, và V8 cài `Map` bằng một hash table có thứ tự. Xóa rồi chèn lại một key là đưa nó xuống cuối. Key đầu tiên của `Map` chính là key lâu nhất chưa dùng:

```ts
class LRUCache<K, V> {
  private map = new Map<K, V>();

  constructor(private capacity: number) {}

  get(key: K): V | undefined {
    if (!this.map.has(key)) return undefined;
    const value = this.map.get(key)!;
    this.map.delete(key); // xóa rồi chèn lại = đưa xuống cuối, thành "mới dùng nhất"
    this.map.set(key, value);
    return value;
  }

  set(key: K, value: V): void {
    this.map.delete(key);
    this.map.set(key, value);
    if (this.map.size > this.capacity) {
      // key đầu tiên trong Map là key lâu nhất chưa được dùng
      const oldest = this.map.keys().next().value as K;
      this.map.delete(oldest);
    }
  }
}

const cache = new LRUCache<string, number>(2);
cache.set("a", 1);
cache.set("b", 2);
cache.get("a"); // "a" thành mới dùng nhất
cache.set("c", 3); // đầy, bỏ "b"
```

Bản này đủ dùng cho phần lớn trường hợp. Bản doubly linked list mình để ở phần Mở rộng, vì phỏng vấn hay hỏi và vì nó cho thấy rõ tại sao mỗi thao tác là `O(1)`.

Linked list còn nằm ngay trong React. Mỗi **Fiber** có ba con trỏ `child`, `sibling` và `return` (trỏ về cha). React duyệt cây component bằng cách đi theo các con trỏ này trong một vòng lặp thay vì đệ quy, nên nó dừng giữa chừng được rồi quay lại làm tiếp. Đó là nền của concurrent rendering.

## Stack: monotonic stack cho bài "lớn hơn kế tiếp"

Stack cơ bản (undo, kiểm tra ngoặc) bài Căn bản đã có. Ở đây mình muốn nói tới một biến thể rất hay gặp: **monotonic stack**, stack mà các giá trị bên trong luôn tăng dần hoặc giảm dần.

Bài toán: với mỗi phần tử, tìm phần tử đầu tiên bên phải lớn hơn nó. Hai vòng lặp thì `O(n²)`. Monotonic stack làm trong một lượt:

```ts
function nextGreater(nums: number[]): number[] {
  const result = Array.from({ length: nums.length }, () => -1);
  const stack: number[] = []; // lưu chỉ số, giá trị giảm dần từ đáy lên đỉnh

  for (let i = 0; i < nums.length; i++) {
    // nums[i] là đáp án cho mọi phần tử nhỏ hơn nó đang chờ trong stack
    while (stack.length > 0 && nums[stack[stack.length - 1]] < nums[i]) {
      result[stack.pop()!] = nums[i];
    }
    stack.push(i);
  }
  return result; // phần tử còn lại trong stack không có ai lớn hơn, giữ -1
}

nextGreater([2, 1, 2, 4, 3]); // [4, 2, 4, -1, -1]
```

Nhìn thì có `while` lồng trong `for`, nhưng mỗi chỉ số chỉ được `push` một lần và `pop` tối đa một lần. Tổng cộng `O(n)`.

Dấu hiệu nhận ra bài dùng được monotonic stack: "phần tử gần nhất bên trái/phải lớn hơn/nhỏ hơn", "bao nhiêu ngày nữa thì nhiệt độ cao hơn", "hình chữ nhật lớn nhất trong biểu đồ cột".

## Queue và deque: đừng dùng `shift()` trong vòng lặp

Mình đo trên Node 22 với 100.000 phần tử:

| Cách lấy phần tử đầu | Thời gian |
| --- | --- |
| `arr.shift()` lặp lại | ~780 ms |
| `arr.unshift(x)` lặp lại | ~790 ms |
| Giữ chỉ số `head` rồi tăng dần | ~5 ms |

`shift` và `unshift` dời cả mảng mỗi lần gọi, nên cả vòng lặp thành `O(n²)`. Với hàng đợi đơn giản, giữ một biến `head` là đủ. Khi cần thêm và bớt ở **cả hai đầu** thì dùng **deque** cài bằng mảng vòng (ring buffer): chỉ số chạy vòng quanh mảng nhờ phép `%`, đầy thì nhân đôi.

```ts
class Deque<T> {
  private buf: (T | undefined)[];
  private head = 0; // chỉ số phần tử đầu tiên
  private count = 0;

  constructor(capacity = 16) {
    this.buf = new Array(capacity);
  }

  get size() {
    return this.count;
  }

  private grow() {
    const old = this.buf;
    this.buf = new Array(old.length * 2);
    // chép lại theo đúng thứ tự, đưa phần tử đầu về chỉ số 0
    for (let i = 0; i < this.count; i++) this.buf[i] = old[(this.head + i) % old.length];
    this.head = 0;
  }

  pushBack(x: T) {
    if (this.count === this.buf.length) this.grow();
    this.buf[(this.head + this.count) % this.buf.length] = x;
    this.count++;
  }

  pushFront(x: T) {
    if (this.count === this.buf.length) this.grow();
    this.head = (this.head - 1 + this.buf.length) % this.buf.length; // lùi head, vòng về cuối nếu âm
    this.buf[this.head] = x;
    this.count++;
  }

  popFront(): T | undefined {
    if (this.count === 0) return undefined;
    const x = this.buf[this.head];
    this.buf[this.head] = undefined; // bỏ tham chiếu để GC thu hồi
    this.head = (this.head + 1) % this.buf.length;
    this.count--;
    return x;
  }

  popBack(): T | undefined {
    if (this.count === 0) return undefined;
    const i = (this.head + this.count - 1) % this.buf.length;
    const x = this.buf[i];
    this.buf[i] = undefined;
    this.count--;
    return x;
  }

  peekFront(): T | undefined {
    return this.count ? this.buf[this.head] : undefined;
  }

  peekBack(): T | undefined {
    return this.count ? this.buf[(this.head + this.count - 1) % this.buf.length] : undefined;
  }
}
```

Một bài cần đúng deque: **giá trị lớn nhất trong mỗi sliding window kích thước `k`**. Deque giữ chỉ số theo giá trị giảm dần. Phần tử mới vào thì đá hết những phần tử nhỏ hơn ở đuôi (chúng không bao giờ làm max được nữa). Phần tử ở đầu trượt ra khỏi cửa sổ thì bỏ.

```ts
function maxSlidingWindow(nums: number[], k: number): number[] {
  const dq = new Deque<number>(); // chỉ số, giá trị giảm dần từ đầu tới cuối
  const out: number[] = [];
  for (let i = 0; i < nums.length; i++) {
    while (dq.size > 0 && nums[dq.peekBack()!] <= nums[i]) dq.popBack();
    dq.pushBack(i);
    if (dq.peekFront()! <= i - k) dq.popFront(); // đầu deque đã ra khỏi cửa sổ
    if (i >= k - 1) out.push(nums[dq.peekFront()!]);
  }
  return out;
}

maxSlidingWindow([1, 3, -1, -3, 5, 3, 6, 7], 3); // [3, 3, 5, 5, 6, 7]
```

Mỗi chỉ số vào và ra deque tối đa một lần, nên cả bài `O(n)`. Dùng heap thì mất `O(n log k)`.

## Hash table: tự viết một cái để hiểu `Map`

Tự cài một hash table nhỏ giúp mình hiểu tại sao `Map` nhanh, và khi nào nó có thể chậm. Bản dưới dùng **chaining**: mỗi bucket là một mảng nhỏ chứa các cặp key–value bị đụng độ (collision).

```ts
class HashTable<V> {
  private buckets: [string, V][][] = Array.from({ length: 8 }, () => []);
  private count = 0;

  // FNV-1a: hàm băm string đơn giản, phân bố khá đều
  private hash(key: string): number {
    let h = 2166136261;
    for (let i = 0; i < key.length; i++) {
      h ^= key.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0) % this.buckets.length;
  }

  get(key: string): V | undefined {
    for (const [k, v] of this.buckets[this.hash(key)]) if (k === key) return v;
    return undefined;
  }

  set(key: string, value: V): void {
    const bucket = this.buckets[this.hash(key)];
    for (const entry of bucket) {
      if (entry[0] === key) {
        entry[1] = value; // key đã có, chỉ cập nhật giá trị
        return;
      }
    }
    bucket.push([key, value]);
    this.count++;
    // load factor vượt 0,75 thì nhân đôi số bucket
    if (this.count / this.buckets.length > 0.75) this.resize();
  }

  delete(key: string): boolean {
    const bucket = this.buckets[this.hash(key)];
    const i = bucket.findIndex(([k]) => k === key);
    if (i === -1) return false;
    bucket.splice(i, 1);
    this.count--;
    return true;
  }

  private resize(): void {
    const old = this.buckets;
    this.buckets = Array.from({ length: old.length * 2 }, () => []);
    this.count = 0;
    // số bucket đổi thì chỉ số đổi, phải băm lại toàn bộ
    for (const bucket of old) for (const [k, v] of bucket) this.set(k, v);
  }
}
```

**Load factor** là số phần tử chia số bucket. Càng cao thì bucket càng dài, tra cứu càng chậm. Giữ nó dưới khoảng 0,75 và nhân đôi khi vượt là cách Java `HashMap` mặc định làm. Lần resize tốn `O(n)`, nhưng chia đều cho các lần `set` thì vẫn là amortized `O(1)`, giống `push` của dynamic array.

Mình chèn 100 key vào bản trên thì số bucket tăng từ 8 lên 256 sau 5 lần resize.

### Khi nào dùng object, khi nào dùng `Map`

Object cũng làm từ điển được, nhưng có vài cái bẫy mình từng dính:

```ts
const counts: Record<string, number> = {};
"constructor" in counts; // true, kế thừa từ Object.prototype

const o: Record<string, string> = {};
o[1 as unknown as string] = "one";
o["1"] = "uno";
Object.keys(o); // ["1"], key số bị ép thành string

Object.keys({ b: 1, 2: 1, a: 1, 1: 1 }); // ["1", "2", "b", "a"], key dạng số luôn lên đầu
```

Quy tắc của mình: object cho dữ liệu có **hình dạng cố định** (một user có `id`, `name`). `Map` cho từ điển **thêm xóa liên tục** hoặc **key do người dùng nhập** (tên tag, từ khóa tìm kiếm), vì không đụng prototype, key giữ nguyên kiểu, `size` có sẵn và thứ tự duyệt là thứ tự chèn. Lỡ cần object làm từ điển thì tạo bằng `Object.create(null)`.

Cần gắn dữ liệu phụ vào một object mà không giữ nó sống mãi (ví dụ cache kết quả tính theo DOM node) thì dùng `WeakMap`. Object bị thu gom thì entry cũng biến mất.

## Binary search tree (BST): phần xóa nút mới khó

Tìm và chèn trong BST khá thẳng: nhỏ hơn rẽ trái, lớn hơn rẽ phải. Xóa có ba trường hợp:

1. Nút lá: bỏ đi.
2. Nút có một con: đưa con lên thế chỗ.
3. Nút có hai con: thay bằng **nút kế tiếp theo thứ tự** (nhỏ nhất của cây con phải), rồi xóa nút kế tiếp đó ở cây con phải.

```ts
class TreeNode {
  left: TreeNode | null = null;
  right: TreeNode | null = null;
  constructor(public key: number) {}
}

function insert(root: TreeNode | null, key: number): TreeNode {
  if (!root) return new TreeNode(key);
  if (key < root.key) root.left = insert(root.left, key);
  else if (key > root.key) root.right = insert(root.right, key);
  return root; // key trùng thì bỏ qua
}

function remove(root: TreeNode | null, key: number): TreeNode | null {
  if (!root) return null;
  if (key < root.key) root.left = remove(root.left, key);
  else if (key > root.key) root.right = remove(root.right, key);
  else {
    // 0 hoặc 1 con: đưa con (có thể là null) lên thế chỗ
    if (!root.left) return root.right;
    if (!root.right) return root.left;
    // 2 con: lấy nút nhỏ nhất của cây con phải
    let successor = root.right;
    while (successor.left) successor = successor.left;
    root.key = successor.key;
    root.right = remove(root.right, successor.key);
  }
  return root;
}
```

Với cây `50, 30, 70, 20, 40, 60, 80` ở bài trước, xóa 50 thì 60 lên làm gốc, duyệt inorder vẫn ra dãy tăng dần.

Còn chèn `1, 2, 3, ..., 1000` theo thứ tự thì sao? Mình đo chiều cao cây: **1000**. Cây lệch thành một đường thẳng, mọi thao tác về `O(n)`, và hàm đệ quy ở trên có nguy cơ tràn stack. Cây tự cân bằng (AVL, Red-Black) xoay nút sau mỗi lần chèn để giữ chiều cao `O(log n)`. Java có `TreeMap`, C++ có `std::map`, còn JavaScript **không có** cấu trúc nào như vậy sẵn.

Thực tế mình xử lý thế nào? Với vài nghìn tới vài chục nghìn phần tử, một **mảng đã sắp xếp** cộng binary search thường là đủ:

```ts
// chỉ số đầu tiên có a[i] >= x (giống bisect_left của Python)
function lowerBound(a: number[], x: number): number {
  let lo = 0;
  let hi = a.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (a[mid] < x) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

const sorted = [10, 20, 30, 40];
sorted.splice(lowerBound(sorted, 25), 0, 25); // [10, 20, 25, 30, 40]
```

Tìm `O(log n)`, chèn `O(n)` vì phải dời phần tử. Nghe tệ hơn BST cân bằng, nhưng dời một khối bộ nhớ liền kề rất nhanh, và code ngắn gọn hơn nhiều so với tự viết Red-Black tree. Khi số phần tử lên hàng triệu và chèn liên tục thì mới đáng tìm thư viện cây cân bằng.

Một họ hàng của BST mà bạn dùng mỗi ngày dù không thấy: **B-tree**. Mỗi nút chứa nhiều key và nhiều con, cây rất thấp, hợp với việc đọc từng trang trên đĩa. Index mặc định của PostgreSQL và MySQL (InnoDB) đều là B-tree.

## Heap: priority queue generic và Dijkstra

Bài Căn bản đã có một min-heap chỉ chứa số. Trong thực tế, mình cần heap chứa object và tự quyết định "ai ưu tiên hơn". Cách làm là truyền vào một hàm so sánh:

```ts
class PriorityQueue<T> {
  private heap: T[] = [];

  // less(a, b) = true nghĩa là a được ưu tiên ra trước b
  constructor(private less: (a: T, b: T) => boolean) {}

  get size() {
    return this.heap.length;
  }

  push(item: T): void {
    const h = this.heap;
    h.push(item);
    let i = h.length - 1;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (!this.less(h[i], h[parent])) break;
      [h[i], h[parent]] = [h[parent], h[i]];
      i = parent;
    }
  }

  pop(): T | undefined {
    const h = this.heap;
    if (h.length === 0) return undefined;
    const top = h[0];
    const last = h.pop()!;
    if (h.length > 0) {
      h[0] = last;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1;
        const r = l + 1;
        let best = i;
        if (l < h.length && this.less(h[l], h[best])) best = l;
        if (r < h.length && this.less(h[r], h[best])) best = r;
        if (best === i) break;
        [h[i], h[best]] = [h[best], h[i]];
        i = best;
      }
    }
    return top;
  }
}
```

Có cái này thì viết **Dijkstra**, tìm đường ngắn nhất trên đồ thị có trọng số không âm, rất gọn. Ý tưởng: luôn mở rộng đỉnh đang có khoảng cách nhỏ nhất, heap trả lời câu "đỉnh nào nhỏ nhất" trong `O(log n)`.

```ts
type Graph = Map<string, [to: string, weight: number][]>;

function dijkstra(graph: Graph, source: string): Map<string, number> {
  const dist = new Map<string, number>([[source, 0]]);
  const pq = new PriorityQueue<[node: string, d: number]>((a, b) => a[1] < b[1]);
  pq.push([source, 0]);

  while (pq.size > 0) {
    const [node, d] = pq.pop()!;
    // bản ghi cũ: đã tìm được đường ngắn hơn tới node này rồi
    if (d > (dist.get(node) ?? Infinity)) continue;
    for (const [next, w] of graph.get(node) ?? []) {
      const nd = d + w;
      if (nd < (dist.get(next) ?? Infinity)) {
        dist.set(next, nd);
        pq.push([next, nd]);
      }
    }
  }
  return dist;
}

const roads: Graph = new Map([
  ["A", [["B", 4], ["C", 1]]],
  ["C", [["B", 2], ["D", 5]]],
  ["B", [["D", 1]]],
]);
dijkstra(roads, "A"); // A: 0, C: 1, B: 3 (qua C), D: 4 (qua C rồi B)
```

Heap không hỗ trợ "giảm khoảng cách của một đỉnh" một cách rẻ, nên mình cứ đẩy bản ghi mới vào và bỏ qua bản ghi cũ khi lấy ra. Cách này đơn giản và đủ nhanh: `O((V + E) log V)`.

## Đồ thị (graph): topological sort và Union-Find

BFS và DFS bài trước đã có. Hai công cụ đồ thị mình thấy hữu ích nhất ngoài đời là hai cái dưới đây.

### Topological sort: build cái gì trước

Một monorepo có `app` cần `ui` và `api`, cả hai cần `utils`. Build theo thứ tự nào? Đây là **topological sort** (sắp xếp topo) trên đồ thị có hướng không chu trình (DAG, directed acyclic graph). Thuật toán Kahn: đếm số phụ thuộc chưa xong của mỗi gói (**in-degree**), gói nào về 0 thì cho vào hàng đợi.

```ts
function topoSort(deps: Record<string, string[]>): string[] {
  const indegree = new Map<string, number>(); // số phụ thuộc chưa build
  const users = new Map<string, string[]>(); // gói -> những gói cần nó

  for (const [pkg, list] of Object.entries(deps)) {
    indegree.set(pkg, indegree.get(pkg) ?? 0);
    for (const d of list) {
      indegree.set(d, indegree.get(d) ?? 0);
      indegree.set(pkg, indegree.get(pkg)! + 1);
      users.set(d, [...(users.get(d) ?? []), pkg]);
    }
  }

  const queue = [...indegree].filter(([, n]) => n === 0).map(([p]) => p);
  const order: string[] = [];
  for (let head = 0; head < queue.length; head++) {
    const pkg = queue[head];
    order.push(pkg);
    for (const u of users.get(pkg) ?? []) {
      indegree.set(u, indegree.get(u)! - 1);
      if (indegree.get(u) === 0) queue.push(u); // mọi phụ thuộc đã xong
    }
  }

  // còn gói chưa vào order nghĩa là có vòng phụ thuộc
  if (order.length !== indegree.size) throw new Error("dependency cycle");
  return order;
}

topoSort({ app: ["ui", "api"], ui: ["utils"], api: ["utils"], utils: [] });
// ["utils", "ui", "api", "app"]
```

Phần kiểm tra cuối là phần mình thích nhất: phát hiện vòng phụ thuộc gần như miễn phí. Task runner trong monorepo, bundler sắp thứ tự module, bảng tính tính lại ô theo công thức đều cần đúng thứ này.

### Union-Find: gom nhóm gần như `O(1)`

**Union-Find** (Disjoint Set Union) trả lời hai câu: "a và b có cùng nhóm không" và "gộp nhóm của a với nhóm của b". Mỗi nhóm là một cây, gốc cây đại diện cho cả nhóm.

```ts
class UnionFind {
  private parent: number[];
  private rank: number[];

  constructor(n: number) {
    this.parent = Array.from({ length: n }, (_, i) => i); // ban đầu mỗi phần tử là một nhóm
    this.rank = Array.from({ length: n }, () => 0);
  }

  find(x: number): number {
    while (this.parent[x] !== x) {
      this.parent[x] = this.parent[this.parent[x]]; // nén đường: trỏ thẳng lên ông
      x = this.parent[x];
    }
    return x;
  }

  union(a: number, b: number): boolean {
    let ra = this.find(a);
    let rb = this.find(b);
    if (ra === rb) return false; // đã cùng nhóm
    if (this.rank[ra] < this.rank[rb]) [ra, rb] = [rb, ra];
    this.parent[rb] = ra; // gắn cây thấp vào dưới cây cao
    if (this.rank[ra] === this.rank[rb]) this.rank[ra]++;
    return true;
  }
}

const uf = new UnionFind(5);
uf.union(0, 1); // true
uf.union(1, 2); // true
uf.union(0, 2); // false, 0 và 2 đã cùng nhóm, cạnh này tạo vòng
```

Hai mẹo **nén đường** và **gộp theo rank** đưa chi phí mỗi thao tác về `O(α(n))`, với α là hàm Ackermann ngược. Với mọi `n` bạn gặp được ngoài đời, α(n) không quá 4, nên coi như hằng số.

`union` trả về `false` khi hai đầu đã cùng nhóm, tức là cạnh đó tạo vòng. Đó là lõi của thuật toán Kruskal tìm cây khung nhỏ nhất. Ngoài bài tập, mình thấy nó hợp cho các việc như gộp tài khoản trùng (cùng email hoặc số điện thoại), đếm số vùng liền nhau trên lưới.

## Trie: tìm theo prefix (tiền tố)

**Trie** (cây tiền tố) lưu chuỗi theo từng ký tự. Các từ chung tiền tố dùng chung đường đi từ gốc. Tìm một từ hay một tiền tố mất `O(L)` với `L` là độ dài chuỗi, không phụ thuộc có bao nhiêu từ trong trie.

```
          (gốc)
            r
         /     \
        e*      u
      / | \    / \
     a  d  m  s   b
     c  u  i  t*  y*
     t* x* x*
```

Dấu `*` đánh dấu nút kết thúc một từ. Ở đây có `re`, `react`, `redux`, `remix`, `rust`, `ruby`.

```ts
class TrieNode {
  children = new Map<string, TrieNode>();
  isWord = false;
}

class Trie {
  private root = new TrieNode();

  insert(word: string): void {
    let node = this.root;
    for (const ch of word) {
      let next = node.children.get(ch);
      if (!next) {
        next = new TrieNode();
        node.children.set(ch, next);
      }
      node = next;
    }
    node.isWord = true;
  }

  private find(prefix: string): TrieNode | null {
    let node = this.root;
    for (const ch of prefix) {
      const next = node.children.get(ch);
      if (!next) return null;
      node = next;
    }
    return node;
  }

  has(word: string): boolean {
    return this.find(word)?.isWord ?? false;
  }

  // gợi ý tối đa `limit` từ bắt đầu bằng prefix (DFS từ nút của prefix)
  suggest(prefix: string, limit = 5): string[] {
    const start = this.find(prefix);
    const out: string[] = [];
    const walk = (node: TrieNode, path: string) => {
      if (out.length >= limit) return;
      if (node.isWord) out.push(path);
      for (const [ch, child] of node.children) walk(child, path + ch);
    };
    if (start) walk(start, prefix);
    return out;
  }
}

const trie = new Trie();
for (const w of ["react", "redux", "remix", "rust", "re", "ruby"]) trie.insert(w);
trie.has("rea"); // false, chỉ là tiền tố
trie.suggest("re"); // ["re", "react", "redux", "remix"]
```

Mình dùng `Map` cho `children` để nhận mọi ký tự, kể cả tiếng Việt có dấu. Nếu chỉ có `a–z` thì mảng 26 ô nhanh và gọn hơn.

Trie là lựa chọn tự nhiên cho cache gợi ý phía client trong bài [thiết kế component Autocomplete](/blog/autocomplete-system-design/). Router HTTP cũng là chỗ trie xuất hiện nhiều: `find-my-way`, router của Fastify, dùng **radix tree**, một trie nén các nhánh chỉ có một con thành một nút (`/api/users` thành một nút thay vì mười nút).

## Bảng độ phức tạp của các cấu trúc trong bài

| Cấu trúc | Thao tác chính | Độ phức tạp |
| --- | --- | --- |
| Mảng đã sắp xếp | Tìm / chèn | `O(log n)` / `O(n)` |
| LRU cache (`Map` hoặc DLL + hash) | `get`, `set` | `O(1)` |
| Monotonic stack | Cả lượt duyệt | `O(n)` tổng |
| Deque (ring buffer) | Thêm, bớt hai đầu | amortized `O(1)` |
| Hash table | Tìm, thêm, xóa | `O(1)` trung bình, `O(n)` xấu nhất |
| BST thường | Tìm, thêm, xóa | `O(log n)` trung bình, `O(n)` khi lệch |
| BST cân bằng (AVL, Red-Black) | Tìm, thêm, xóa | `O(log n)` |
| Priority queue (heap) | `push`, `pop` / xem đỉnh | `O(log n)` / `O(1)` |
| Dijkstra với heap | Cả đồ thị | `O((V + E) log V)` |
| Sắp xếp topo (Kahn) | Cả đồ thị | `O(V + E)` |
| Union-Find | `find`, `union` | `O(α(n))`, coi như `O(1)` |
| Trie | Tìm từ, tìm tiền tố | `O(L)`, `L` là độ dài chuỗi |
| Bloom filter | Thêm, kiểm tra | `O(k)`, `k` là số hàm băm |

## Chọn cấu trúc theo câu hỏi bạn đặt cho dữ liệu

Bài trước có bảng chọn theo dấu hiệu đề bài. Lần này mình chọn theo **câu hỏi bạn hỏi dữ liệu nhiều nhất**:

| Bạn cần hỏi nhiều nhất | Dùng |
| --- | --- |
| "Phần tử thứ `i` là gì?" | Mảng |
| "Key này có không, giá trị là gì?" | `Map` / `Set` |
| "Cái nào lâu nhất chưa dùng?" | LRU (`Map` có thứ tự) |
| "Cái nào nhỏ nhất / gấp nhất?" | Priority queue |
| "Phần tử nào nhỏ nhất mà ≥ x?" | Mảng đã sắp xếp + `lowerBound`, hoặc cây cân bằng |
| "Lấy ra ở cả hai đầu" | Deque |
| "Phần tử gần nhất lớn hơn nằm ở đâu?" | Monotonic stack |
| "Từ nào bắt đầu bằng chuỗi này?" | Trie |
| "Làm cái nào trước?" | Sắp xếp topo |
| "Hai thứ này có cùng nhóm không?" | Union-Find |
| "Chắc chắn chưa thấy cái này?" (chấp nhận sai một chiều) | Bloom filter |

:::advanced
### LRU cache bằng doubly linked list

Bản này giống cách Java `LinkedHashMap` hay các ngôn ngữ không có `Map` giữ thứ tự làm. `head` là nút mới dùng nhất, `tail` là nút lâu nhất.

```ts
interface DNode<K, V> {
  key: K;
  value: V;
  prev: DNode<K, V> | null;
  next: DNode<K, V> | null;
}

class LinkedLRU<K, V> {
  private map = new Map<K, DNode<K, V>>();
  private head: DNode<K, V> | null = null; // mới dùng nhất
  private tail: DNode<K, V> | null = null; // lâu nhất chưa dùng

  constructor(private capacity: number) {}

  // gỡ nút ra khỏi danh sách: chỉ đổi con trỏ của hai hàng xóm, O(1)
  private unlink(node: DNode<K, V>) {
    if (node.prev) node.prev.next = node.next;
    else this.head = node.next;
    if (node.next) node.next.prev = node.prev;
    else this.tail = node.prev;
    node.prev = node.next = null;
  }

  private pushFront(node: DNode<K, V>) {
    node.next = this.head;
    if (this.head) this.head.prev = node;
    this.head = node;
    if (!this.tail) this.tail = node;
  }

  get(key: K): V | undefined {
    const node = this.map.get(key);
    if (!node) return undefined;
    this.unlink(node);
    this.pushFront(node);
    return node.value;
  }

  set(key: K, value: V): void {
    const existing = this.map.get(key);
    if (existing) {
      existing.value = value;
      this.unlink(existing);
      this.pushFront(existing);
      return;
    }
    const node: DNode<K, V> = { key, value, prev: null, next: null };
    this.map.set(key, node);
    this.pushFront(node);
    if (this.map.size > this.capacity && this.tail) {
      const lru = this.tail; // cắt đuôi
      this.unlink(lru);
      this.map.delete(lru.key);
    }
  }
}
```

Nút giữ lại `key` để khi cắt đuôi còn biết xóa entry nào trong `Map`. Đây là chỗ hay quên nhất khi viết trên bảng.

### Bloom filter: trả lời "chắc chắn không có" bằng rất ít bộ nhớ

**Bloom filter** là một mảng bit cộng `k` hàm băm. Thêm phần tử thì bật `k` bit. Kiểm tra thì xem cả `k` bit có bật không. Có một bit tắt là **chắc chắn chưa thêm**. Tất cả đều bật thì **có thể** đã thêm, vì các phần tử khác có thể bật trùng những bit đó.

```ts
// trộn bit cho hash phân bố đều hơn (bước cuối của MurmurHash3)
function fmix(h: number): number {
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}

class BloomFilter {
  private bits: Uint8Array;

  constructor(private size: number, private hashes: number) {
    this.bits = new Uint8Array(Math.ceil(size / 8));
  }

  private positions(item: string): number[] {
    let h = 2166136261;
    for (let i = 0; i < item.length; i++) h = Math.imul(h ^ item.charCodeAt(i), 16777619);
    const h1 = fmix(h);
    const h2 = fmix(h ^ 0x9e3779b9) | 1;
    // double hashing: tạo k vị trí từ 2 hash thay vì viết k hàm băm
    return Array.from({ length: this.hashes }, (_, i) => ((h1 + Math.imul(i, h2)) >>> 0) % this.size);
  }

  add(item: string): void {
    for (const p of this.positions(item)) this.bits[p >> 3] |= 1 << (p & 7);
  }

  mightHave(item: string): boolean {
    return this.positions(item).every((p) => (this.bits[p >> 3] & (1 << (p & 7))) !== 0);
  }
}

// 1000 phần tử, tỉ lệ dương tính giả mục tiêu 1%: m ≈ 9586 bit, k = 7
const seen = new BloomFilter(9586, 7);
```

Với 1000 phần tử và 1% dương tính giả, công thức cho `m = -n·ln(p) / (ln 2)²` ≈ 9586 bit và `k = (m/n)·ln 2` ≈ 7. Cả filter chỉ tốn khoảng **1,2 KB**. Mình thử 100.000 chuỗi chưa từng thêm, tỉ lệ báo nhầm đo được là 1,1%, sát lý thuyết.

Bản đầu tiên mình viết dùng hai hàm băm đơn giản hơn và đo ra 2,8%, gần gấp ba. Bài học: chất lượng hàm băm ảnh hưởng thẳng tới con số, nên đo lại thay vì tin công thức.

Dùng khi nào? Khi cần lọc nhanh "chắc chắn chưa có" trước một thao tác đắt: kiểm tra username đã có người dùng trước khi hỏi database, bỏ qua đọc đĩa cho key không tồn tại (Cassandra, RocksDB dùng cách này). Bloom filter không xóa được phần tử. Cần xóa thì tìm hiểu counting Bloom filter hoặc cuckoo filter.

### Khi nào nên tự viết, khi nào dùng thư viện

Ngoài phỏng vấn, mình chỉ tự viết khi cấu trúc ngắn và dễ kiểm tra: LRU bằng `Map`, deque, Union-Find, trie đơn giản. Với cây cân bằng hay heap dùng ở production, mình chọn thư viện có test kỹ, vì lỗi ở điều kiện biên (heap rỗng, xóa nút gốc, xoay cây) rất khó thấy bằng mắt.
:::

## Mình luyện thế nào

Mỗi cấu trúc trong bài, mình viết lại hai lần: lần đầu nhìn tài liệu, lần hai sau vài ngày, không nhìn gì. Lần hai luôn lộ ra chỗ hổng, thường ở điều kiện biên: deque đầy đúng lúc `head` đang ở giữa mảng, BST xóa nút gốc, heap còn đúng một phần tử.

Sau đó mình viết vài dòng `console.log` so với kết quả tính tay, như các ví dụ trong bài. Rẻ hơn viết test đầy đủ, mà bắt được phần lớn lỗi.

Nếu bạn mới bắt đầu, đọc [Căn bản DSA](/blog/dsa-fundamentals/) trước rồi quay lại đây. Nếu đang ôn phỏng vấn, LRU cache, monotonic stack và Union-Find là ba thứ mình thấy đáng đầu tư nhất trong bài này.

## Nguồn tham khảo

- [Elements kinds in V8](https://v8.dev/blog/elements-kinds), blog V8
- [V8 Deep Dives: Understanding Map Internals](https://itnext.io/v8-deep-dives-understanding-map-internals-45eb94a183df), Andrey Pechkurov
- [Deterministic hash tables](https://wiki.mozilla.org/User:Jorend/Deterministic_hash_tables), Jason Orendorff (Mozilla)
- [The how and why on React's usage of linked list in Fiber](https://medium.com/dailyjs/the-how-and-why-on-reacts-usage-of-linked-list-in-fiber-67f1014d0eb7), Max Koretskyi
- [find-my-way](https://www.npmjs.com/package/find-my-way), router radix tree của Fastify
