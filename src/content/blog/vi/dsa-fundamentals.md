---
title: "Căn bản DSA: Big-O, các cấu trúc dữ liệu cốt lõi và 5 mẫu tư duy giải bài"
seoTitle: "Căn bản DSA: Big-O, cấu trúc dữ liệu và giải thuật"
description: "Ghi chép hệ thống lại cấu trúc dữ liệu và giải thuật (DSA) cho lập trình viên: đọc Big-O, mảng, danh sách liên kết, stack, queue, hash table, cây, heap, đồ thị, tìm kiếm, sắp xếp, BFS/DFS và 5 mẫu tư duy, kèm code TypeScript đã chạy thử."
pubDate: 2026-12-06T00:30:00+07:00
category: dsa
tags: [dsa, algorithms, data-structures, big-o, typescript]
---

:::tldr
- **Cấu trúc dữ liệu** là cách xếp dữ liệu trong bộ nhớ. **Giải thuật** là các bước biến input thành output. Chọn đúng cấu trúc thì giải thuật thường tự đơn giản đi.
- **Big-O** đo số bước tăng thế nào khi `n` tăng, bỏ hằng số và bậc thấp. Thứ tự từ nhanh tới chậm: `O(1)`, `O(log n)`, `O(n)`, `O(n log n)`, `O(n²)`, `O(2ⁿ)`.
- Mảng đọc theo chỉ số `O(1)`, chèn giữa `O(n)`. Danh sách liên kết thì ngược lại. Hash table (`Map`, `Set`) tra cứu trung bình `O(1)`.
- Stack là LIFO (undo, call stack, kiểm tra ngoặc). Queue là FIFO (hàng đợi tác vụ, BFS). Heap lấy min/max nhanh (Top-K). BST cân bằng giữ dữ liệu có thứ tự với `O(log n)`.
- Binary search (tìm kiếm nhị phân) `O(log n)` cần mảng đã sắp xếp. Sắp xếp tốt nhất cho dữ liệu lớn là `O(n log n)`.
- BFS dùng queue, tìm đường ngắn nhất trên đồ thị không trọng số. DFS dùng stack hoặc đệ quy, đi sâu rồi quay lui.
- Năm mẫu tư duy hay dùng: two pointers, sliding window, divide and conquer, greedy, dynamic programming.
:::

Sau khi thi [chứng chỉ Problem Solving của HackerRank](/blog/hackerrank-problem-solving-certification/), mình nhận ra kiến thức DSA của mình nằm rải rác: nhớ cách giải từng bài, nhưng thiếu một bản đồ chung để biết bài nào nên nghĩ tới cấu trúc nào. Nên mình ngồi viết lại phần căn bản theo một thứ tự cho dễ ôn.

Bài này dành cho người mới bắt đầu hoặc người đã code lâu nhưng muốn hệ thống lại. Code viết bằng TypeScript, mọi đoạn đều đã chạy thử trên Node 22. Chỉ cần ôn nhanh thì bấm **TL;DR**. Muốn đọc thêm phần sâu (amortized, hash flooding, tự viết heap...) thì chọn **Mở rộng**.

## Hai định nghĩa trước đã

**Cấu trúc dữ liệu (data structure)** là cách tổ chức dữ liệu trong bộ nhớ để đọc hoặc cập nhật nhanh. Mảng, `Map`, cây, đồ thị đều là cấu trúc dữ liệu.

**Giải thuật (algorithm)** là một chuỗi bước hữu hạn, rõ ràng, nhận input và cho ra output. Binary search, merge sort, BFS là giải thuật.

Hai thứ này đi cùng nhau. Ví dụ kiểm tra một mảng có phần tử trùng không: so từng cặp thì mất `O(n²)`. Đổi sang dùng `Set` thì chỉ cần một vòng lặp:

```ts
function hasDuplicate(nums: number[]): boolean {
  const seen = new Set<number>();
  for (const n of nums) {
    if (seen.has(n)) return true; // đã gặp số này rồi
    seen.add(n);
  }
  return false;
}

hasDuplicate([3, 1, 4, 1]); // true
```

Giải thuật gần như không đổi. Đổi cấu trúc dữ liệu là đủ để từ `O(n²)` xuống `O(n)`.

## Big-O: đếm bước, không đếm giây

Thời gian chạy tính bằng giây phụ thuộc CPU, ngôn ngữ, cả nhiệt độ máy. Big-O bỏ qua mấy thứ đó và chỉ hỏi: **khi `n` tăng gấp đôi, số bước tăng thế nào?**

Quy tắc rút gọn: bỏ hằng số, bỏ số hạng bậc thấp. `3n² + 5n + 10` viết gọn là `O(n²)`, vì khi `n` lớn thì `n²` lấn át hết.

| Ký hiệu | Tên | Ví dụ | Với n = 1 triệu |
| --- | --- | --- | --- |
| `O(1)` | Hằng số | `arr[i]`, `map.get(key)` | 1 bước |
| `O(log n)` | Logarit | Tìm kiếm nhị phân | ~20 bước |
| `O(n)` | Tuyến tính | Một vòng lặp qua mảng | 1 triệu bước |
| `O(n log n)` | Tuyến tính-logarit | Merge sort, `Array.prototype.sort` | ~20 triệu bước |
| `O(n²)` | Bậc hai | Hai vòng lặp lồng nhau, bubble sort | 1 nghìn tỷ bước |
| `O(2ⁿ)` | Hàm mũ | Fibonacci đệ quy không nhớ, duyệt mọi tập con | Không chạy nổi |

Cột cuối là lý do Big-O quan trọng. Giữa `O(n log n)` và `O(n²)` với một triệu phần tử là khác biệt giữa vài chục mili giây và vài giờ.

Big-O cũng dùng cho **bộ nhớ phụ (space complexity)**: hàm `hasDuplicate` ở trên tốn `O(n)` bộ nhớ cho cái `Set`.

### Trade-off giữa thời gian và bộ nhớ

Phần lớn tối ưu trong thực tế là dùng thêm bộ nhớ để chạy nhanh hơn. Bài kinh điển "tìm hai số có tổng bằng `target`": hai vòng lặp thì `O(n²)` thời gian, `O(1)` bộ nhớ. Thêm một `Map` lưu số đã gặp thì còn `O(n)` thời gian, đổi lại `O(n)` bộ nhớ:

```ts
function twoSum(nums: number[], target: number): [number, number] | null {
  const indexOf = new Map<number, number>(); // giá trị -> chỉ số
  for (let i = 0; i < nums.length; i++) {
    const j = indexOf.get(target - nums[i]);
    if (j !== undefined) return [j, i];
    indexOf.set(nums[i], i);
  }
  return null;
}

twoSum([3, 8, 11, 5], 13); // [1, 3] vì 8 + 5 = 13
```

Cache, memoization, index trong database đều là cùng một ý này.

## Mảng (array) và danh sách liên kết (linked list)

**Mảng** xếp phần tử liền nhau trong bộ nhớ. Biết địa chỉ phần tử đầu thì tính ra ngay địa chỉ phần tử thứ `i`, nên `arr[i]` là `O(1)`. Bộ nhớ liền kề cũng hợp với cache của CPU, nên duyệt mảng thực tế rất nhanh.

Điểm yếu: chèn hoặc xóa ở đầu hay giữa mảng phải dời mọi phần tử phía sau, tốn `O(n)`.

```
Mảng (liền kề):          [12][25][37][49]     arr[2] -> 37 ngay lập tức
                          0   1   2   3

Danh sách liên kết:      12 -> 25 -> 37 -> null    muốn tới 37 phải đi từ 12
```

**Danh sách liên kết (linked list)** gồm các nút nằm rải rác, mỗi nút giữ giá trị và con trỏ tới nút kế (singly) hoặc cả nút trước (doubly). Chèn hay xóa ở đầu, hoặc ngay sau một nút đã cầm sẵn, chỉ là đổi vài con trỏ: `O(1)`. Đổi lại không có chỉ số, muốn tìm phần tử thứ `i` phải đi từ đầu: `O(n)`.

Trong JavaScript, mình gần như chỉ dùng mảng. Linked list hay gặp trong bài tập và bên trong các thư viện (ví dụ LRU cache ghép doubly linked list với `Map`).

## Stack và queue

**Stack (ngăn xếp)** theo kiểu vào sau ra trước (LIFO). `push`, `pop`, `peek` đều `O(1)`. Bạn đã dùng stack mỗi ngày: nút Undo, call stack của JavaScript, nút Back của trình duyệt.

Bài kiểm tra dấu ngoặc là ví dụ gọn nhất:

```ts
function isBalanced(s: string): boolean {
  const pairs: Record<string, string> = { ")": "(", "]": "[", "}": "{" };
  const stack: string[] = [];
  for (const ch of s) {
    if (ch === "(" || ch === "[" || ch === "{") stack.push(ch);
    else if (ch in pairs) {
      // gặp ngoặc đóng thì ngoặc mở gần nhất phải khớp
      if (stack.pop() !== pairs[ch]) return false;
    }
  }
  return stack.length === 0; // còn ngoặc mở chưa đóng là sai
}

isBalanced("{[()]}"); // true
isBalanced("([)]"); // false
```

**Queue (hàng đợi)** theo kiểu vào trước ra trước (FIFO). `enqueue` thêm vào cuối, `dequeue` lấy ở đầu, lý tưởng đều `O(1)`. Dùng cho hàng đợi tác vụ, buffer, và BFS ở phần sau.

Một cái bẫy trong JavaScript: `array.shift()` là `O(n)` vì phải dời cả mảng. Mình thử rút 100.000 phần tử bằng `shift()` trên Node 22, mất khoảng 0,7 giây. Cách đơn giản là giữ một chỉ số `head` và tăng dần, như trong đoạn BFS bên dưới.

## Hash table: `Map` và `Set`

Hash table dùng **hàm băm** biến key thành chỉ số của một mảng bên dưới, rồi cất cặp key–value ở đó. Tìm, thêm, xóa trung bình đều `O(1)`.

Hai key khác nhau có thể băm ra cùng một chỉ số, gọi là **đụng độ (collision)**. Có hai cách xử lý chính: mỗi ô giữ một danh sách nhỏ (chaining), hoặc tìm ô trống kế tiếp (open addressing).

Trong JavaScript, `Map` và `Set` là hash table. Đây là cấu trúc mình dùng nhiều nhất: đếm tần suất, khử trùng lặp, tra cứu theo id, làm cache. Nếu chỉ nhớ một mẹo từ bài này thì là: **thấy vòng lặp lồng nhau để "tìm xem có không", thử thay vòng trong bằng `Map` hoặc `Set`**.

:::advanced
### Dynamic array (mảng động) và chi phí amortized (khấu hao)

`push` vào mảng JavaScript được coi là `O(1)`, dù thỉnh thoảng engine phải cấp vùng nhớ mới lớn hơn (thường gấp khoảng 1,5 tới 2 lần) rồi chép toàn bộ sang. Lần chép đó tốn `O(n)`, nhưng nó hiếm tới mức chia đều cho mọi lần `push` thì mỗi lần vẫn là hằng số. Người ta gọi là **amortized O(1)**.

Hệ quả thực tế: nếu biết trước kích thước, `new Array(n)` hoặc typed array (`Int32Array`) tránh được các lần cấp lại, và với số nguyên thì còn gọn bộ nhớ hơn nhiều.

### Hash table có worst case `O(n)`

`O(1)` của hash table là **trung bình**. Nếu nhiều key rơi vào cùng một ô, tra cứu thoái hóa về `O(n)`. Kẻ tấn công từng lợi dụng chuyện này (hash flooding): gửi hàng nghìn key cố tình đụng độ để làm server chậm hẳn. Vì vậy các runtime hiện đại dùng hàm băm có seed ngẫu nhiên cho string.

Thêm một chi tiết hay quên: `Map` dùng so sánh kiểu SameValueZero. Object làm key được so theo **tham chiếu**, nên `map.get({ id: 1 })` không bao giờ tìm thấy object `{ id: 1 }` khác mà bạn đã `set` trước đó. Muốn tra theo nội dung thì tự tạo key string, ví dụ `` `${x},${y}` ``.
:::

## Cây (tree) và binary search tree (BST)

Cây có một nút gốc (root), các nút cha–con, và nút lá (leaf) không có con. DOM, cây thư mục, AST của TypeScript đều là cây.

**Binary search tree (BST, cây tìm kiếm nhị phân)** thêm một luật: mọi nút bên trái nhỏ hơn nút cha, mọi nút bên phải lớn hơn.

```
            50
          /    \
        30      70
       /  \    /  \
      20  40  60  80
```

Tìm 60: so với 50, lớn hơn nên rẽ phải. So với 70, nhỏ hơn nên rẽ trái. Gặp 60. Mỗi bước bỏ được một nửa số nút, nên tìm, thêm, xóa trung bình `O(log n)`.

Cẩn thận: nếu thêm dữ liệu đã sắp xếp (10, 20, 30...) vào BST thường, cây lệch thành một đường thẳng và mọi thao tác về `O(n)`. Thực tế người ta dùng cây tự cân bằng như AVL hay Red-Black tree.

Bốn cách duyệt cây cần nhớ:

| Cách duyệt | Thứ tự | Dùng khi |
| --- | --- | --- |
| Preorder | Gốc, trái, phải | Sao chép hoặc tuần tự hóa cây |
| Inorder | Trái, gốc, phải | Trên BST cho dãy tăng dần (cây trên: 20, 30, 40, 50, 60, 70, 80) |
| Postorder | Trái, phải, gốc | Xóa cây, tính toán từ lá lên gốc (ví dụ tổng dung lượng thư mục) |
| Level-order | Từng tầng, trái sang phải | Dùng queue, giống BFS |

## Heap và đồ thị (graph)

**Heap** là cây nhị phân hoàn chỉnh, cất gọn trong một mảng. Với min-heap, cha luôn nhỏ hơn hoặc bằng con, nên phần tử nhỏ nhất luôn nằm ở gốc. Xem gốc `O(1)`, thêm hoặc rút gốc `O(log n)`. Max-heap thì ngược lại.

Heap còn gọi là **priority queue**: hàng đợi mà ai ưu tiên cao thì ra trước. Dùng cho bài Top-K, lập lịch tác vụ theo độ ưu tiên, và giải thuật Dijkstra. JavaScript không có heap sẵn, phần Mở rộng có một bản tự viết.

**Đồ thị (graph)** gồm tập đỉnh `V` và tập cạnh `E`. Cạnh có thể có hướng hoặc không, có trọng số hoặc không. Mạng bạn bè, bản đồ đường đi, dependency giữa các package đều là đồ thị.

Hai cách lưu:

- **Danh sách kề (adjacency list):** mỗi đỉnh giữ danh sách hàng xóm, tốn `O(V + E)` bộ nhớ. Hợp với đồ thị thưa, tức là phần lớn đồ thị thực tế. Trong TypeScript mình hay dùng `Map<string, string[]>`.
- **Ma trận kề (adjacency matrix):** bảng `V × V`, tốn `O(V²)` bộ nhớ nhưng kiểm tra hai đỉnh có nối nhau không chỉ `O(1)`. Hợp khi đồ thị dày và nhỏ.

## Bảng độ phức tạp (average case)

| Cấu trúc | Truy cập | Tìm kiếm | Chèn | Xóa |
| --- | --- | --- | --- | --- |
| Mảng | `O(1)` | `O(n)` | `O(n)` | `O(n)` |
| Danh sách liên kết | `O(n)` | `O(n)` | `O(1)`\* | `O(1)`\* |
| Stack / Queue | `O(n)` | `O(n)` | `O(1)` | `O(1)` |
| Hash table | — | `O(1)` | `O(1)` | `O(1)` |
| BST cân bằng | `O(log n)` | `O(log n)` | `O(log n)` | `O(log n)` |
| Min / Max heap | `O(1)` (gốc) | `O(n)` | `O(log n)` | `O(log n)` |

\* Ở đầu danh sách, hoặc khi đã cầm sẵn con trỏ tới nút đứng trước.

## Tìm kiếm: linear search và binary search

**Linear search** (tìm kiếm tuyến tính) xét từng phần tử, `O(n)`, dùng được với mọi mảng. `Array.prototype.includes` và `indexOf` làm đúng như vậy.

**Tìm kiếm nhị phân** cần mảng **đã sắp xếp**. So với phần tử giữa, rồi bỏ một nửa không cần xét. Mảng một triệu phần tử chỉ cần tối đa 20 lần so sánh.

```ts
function binarySearch(arr: number[], target: number): number {
  let left = 0;
  let right = arr.length - 1;
  while (left <= right) {
    // viết thế này thay vì (left + right) / 2 để tránh tràn số ở ngôn ngữ khác
    const mid = left + Math.floor((right - left) / 2);
    if (arr[mid] === target) return mid;
    if (arr[mid] < target) left = mid + 1; // bỏ nửa trái
    else right = mid - 1; // bỏ nửa phải
  }
  return -1;
}

binarySearch([2, 5, 8, 12, 16, 23, 38], 23); // 5
```

Lỗi hay gặp nhất của mình với binary search là điều kiện biên: `<` hay `<=`, `mid + 1` hay `mid`. Viết xong thì thử ngay với mảng rỗng, mảng một phần tử, và target nằm ở hai đầu.

## Sắp xếp (sorting)

| Giải thuật | Trung bình | Xấu nhất | Bộ nhớ phụ | Ổn định |
| --- | --- | --- | --- | --- |
| Bubble sort | `O(n²)` | `O(n²)` | `O(1)` | Có |
| Insertion sort | `O(n²)` | `O(n²)` | `O(1)` | Có |
| Merge sort | `O(n log n)` | `O(n log n)` | `O(n)` | Có |
| Quick sort | `O(n log n)` | `O(n²)` | `O(log n)` | Không |

**Ổn định (stable)** nghĩa là hai phần tử bằng nhau giữ nguyên thứ tự ban đầu. Quan trọng khi sắp xếp nhiều lần: sắp theo tên trước, rồi theo phòng ban, thì trong cùng phòng ban vẫn đúng thứ tự tên.

Bubble sort và insertion sort dễ viết nhưng chỉ hợp với mảng rất nhỏ hoặc gần như đã có thứ tự (insertion sort khi đó gần `O(n)`). Dữ liệu lớn thì dùng nhóm `O(n log n)`.

Merge sort là ví dụ đẹp của chia để trị: chia đôi, sắp từng nửa, rồi trộn lại.

```ts
function mergeSort(arr: number[]): number[] {
  if (arr.length <= 1) return arr; // điều kiện dừng
  const mid = arr.length >> 1;
  const left = mergeSort(arr.slice(0, mid));
  const right = mergeSort(arr.slice(mid));
  const out: number[] = [];
  let i = 0;
  let j = 0;
  while (i < left.length && j < right.length) {
    // dùng <= để giữ tính ổn định
    out.push(left[i] <= right[j] ? left[i++] : right[j++]);
  }
  return out.concat(left.slice(i), right.slice(j));
}

mergeSort([38, 27, 43, 3, 9, 82, 10]); // [3, 9, 10, 27, 38, 43, 82]
```

Trong code thật, cứ dùng `Array.prototype.sort`. Nó ổn định từ ES2019. Nhưng có một cái bẫy cũ mà mình vẫn thấy trong code review:

```ts
[10, 9, 1, 100].sort(); // [1, 10, 100, 9]  so sánh như chuỗi!
[10, 9, 1, 100].sort((a, b) => a - b); // [1, 9, 10, 100]
```

Không truyền hàm so sánh thì `sort` đổi mọi thứ sang string rồi so theo từ điển. Với số, luôn truyền `(a, b) => a - b`.

## Đệ quy (recursion), BFS và DFS

**Đệ quy** là hàm tự gọi lại chính nó với bài toán nhỏ hơn. Hàm đệ quy đúng luôn có hai phần: **điều kiện dừng (base case)** và **bước đệ quy** tiến dần về điều kiện dừng. Quên điều kiện dừng là gặp ngay `RangeError: Maximum call stack size exceeded`.

**BFS (duyệt theo chiều rộng)** dùng queue, thăm các đỉnh cách gốc 1 bước, rồi 2 bước, rồi 3 bước. Vì đi theo từng lớp, lần đầu chạm tới đích chính là đường ngắn nhất trên đồ thị không trọng số.

```ts
function shortestPath(graph: Map<string, string[]>, start: string, goal: string): number {
  const dist = new Map<string, number>([[start, 0]]);
  const queue: string[] = [start];
  let head = 0; // dùng chỉ số thay cho shift() để dequeue là O(1)
  while (head < queue.length) {
    const node = queue[head++];
    if (node === goal) return dist.get(node)!;
    for (const next of graph.get(node) ?? []) {
      if (!dist.has(next)) {
        // dist vừa lưu khoảng cách vừa đánh dấu đã thăm
        dist.set(next, dist.get(node)! + 1);
        queue.push(next);
      }
    }
  }
  return -1; // không có đường đi
}

const graph = new Map([
  ["A", ["B", "C"]],
  ["B", ["D"]],
  ["C", ["D", "E"]],
  ["D", ["F"]],
  ["E", ["F"]],
  ["F", []],
]);
shortestPath(graph, "A", "F"); // 3
```

**DFS (duyệt theo chiều sâu)** dùng stack hoặc đệ quy, đi hết một nhánh rồi mới quay lui. Hợp với kiểm tra chu trình, tìm thành phần liên thông, topological sort (ví dụ thứ tự build các package phụ thuộc nhau), giải mê cung.

Cả hai đều `O(V + E)`: mỗi đỉnh và mỗi cạnh được xét một lần.

## 5 mẫu tư duy giải bài

Học thuộc từng lời giải thì rất nhanh quên. Mình thấy dễ nhớ hơn khi nhận ra bài đó thuộc mẫu nào.

### Two pointers (hai con trỏ)

Hai chỉ số chạy từ hai đầu (hoặc cùng chiều) trên mảng đã sắp xếp. Tìm cặp có tổng bằng `target` từ `O(n²)` xuống `O(n)`:

```ts
function pairWithSum(sorted: number[], target: number): [number, number] | null {
  let i = 0;
  let j = sorted.length - 1;
  while (i < j) {
    const sum = sorted[i] + sorted[j];
    if (sum === target) return [i, j];
    if (sum < target) i++; // cần tổng lớn hơn, dời con trỏ trái
    else j--; // cần tổng nhỏ hơn, dời con trỏ phải
  }
  return null;
}

pairWithSum([1, 3, 4, 6, 9, 11], 13); // [2, 4] vì 4 + 9 = 13
```

### Sliding window (cửa sổ trượt)

Giữ một đoạn con liên tiếp, trượt hai đầu thay vì tính lại từ đầu. Ví dụ chuỗi con dài nhất không lặp ký tự:

```ts
function longestUniqueSubstring(s: string): number {
  const lastSeen = new Map<string, number>(); // ký tự -> vị trí gần nhất
  let left = 0;
  let best = 0;
  for (let right = 0; right < s.length; right++) {
    const prev = lastSeen.get(s[right]);
    // ký tự đã có trong cửa sổ thì kéo mép trái qua khỏi nó
    if (prev !== undefined && prev >= left) left = prev + 1;
    lastSeen.set(s[right], right);
    best = Math.max(best, right - left + 1);
  }
  return best;
}

longestUniqueSubstring("abcabcbb"); // 3 ("abc")
```

### Divide and conquer (chia để trị)

Tách bài lớn thành các bài con độc lập, giải đệ quy, rồi gộp kết quả. Merge sort, quick sort và binary search ở trên đều theo mẫu này.

### Greedy (tham lam)

Mỗi bước chọn phương án tốt nhất trước mắt và không quay lại. Nhanh và code ngắn, nhưng chỉ đúng khi bài toán có tính chất cho phép. Ví dụ xếp được nhiều cuộc họp nhất vào một phòng: luôn chọn cuộc họp **kết thúc sớm nhất** còn xếp được.

```ts
function maxMeetings(meetings: [number, number][]): number {
  const sorted = [...meetings].sort((a, b) => a[1] - b[1]); // theo giờ kết thúc
  let count = 0;
  let lastEnd = -Infinity;
  for (const [start, end] of sorted) {
    if (start >= lastEnd) {
      count++;
      lastEnd = end;
    }
  }
  return count;
}

maxMeetings([[1, 4], [3, 5], [0, 6], [5, 7], [8, 9], [5, 9]]); // 3
```

Nếu chọn theo "bắt đầu sớm nhất" hay "ngắn nhất" thì có trường hợp sai. Tham lam luôn cần một lý do vì sao lựa chọn cục bộ không làm hỏng kết quả cuối.

### Dynamic programming (quy hoạch động)

Dùng khi bài toán có **bài con lặp lại**. Fibonacci đệ quy thuần tính `fib(3)` hàng trăm lần, nên là `O(2ⁿ)`. Lưu lại kết quả thì mỗi giá trị chỉ tính một lần:

```ts
// Memoization: đệ quy có nhớ (top-down)
function fib(n: number, memo = new Map<number, number>()): number {
  if (n < 2) return n;
  if (memo.has(n)) return memo.get(n)!;
  const value = fib(n - 1, memo) + fib(n - 2, memo);
  memo.set(n, value);
  return value;
}

// Tabulation: đi từ bài nhỏ lên (bottom-up), chỉ giữ hai giá trị cuối
function fibTable(n: number): number {
  if (n < 2) return n;
  let prev = 0;
  let curr = 1;
  for (let i = 2; i <= n; i++) [prev, curr] = [curr, prev + curr];
  return curr;
}

fib(50); // 12586269025, chạy tức thì
```

Bản đệ quy thuần với `n = 50` thì chạy không xong trong thời gian hợp lý.

## Bảng chọn nhanh theo dấu hiệu bài toán

| Thấy dấu hiệu này | Nghĩ tới | Độ phức tạp mục tiêu |
| --- | --- | --- |
| Tra cứu nhanh, đếm tần suất, kiểm tra trùng | `Map` / `Set` | `O(1)` mỗi thao tác |
| Mảng đã sắp xếp, tìm giá trị hoặc cặp | Binary search, hai con trỏ | `O(log n)` / `O(n)` |
| Đoạn con, chuỗi con liên tiếp | Cửa sổ trượt, prefix sum | `O(n)` |
| Top-K lớn nhất hoặc nhỏ nhất | Heap | `O(n log k)` |
| Đường ngắn nhất, đồ thị không trọng số | BFS | `O(V + E)` |
| Thử mọi khả năng, có bài con lặp lại | Quy hoạch động | Đa thức, ví dụ `O(n × W)` |
| Ngoặc lồng nhau, undo, "phần tử lớn hơn kế tiếp" | Stack | `O(n)` |

:::advanced
### Tự viết min-heap trong TypeScript

Heap lưu trong mảng: nút ở chỉ số `i` có con ở `2i + 1` và `2i + 2`, cha ở `(i - 1) >> 1`. Thêm phần tử thì đẩy ngược lên (sift up), rút gốc thì đưa phần tử cuối lên gốc rồi đẩy xuống (sift down).

```ts
class MinHeap {
  private data: number[] = [];

  get size() {
    return this.data.length;
  }

  peek(): number | undefined {
    return this.data[0];
  }

  push(value: number): void {
    const a = this.data;
    a.push(value);
    let i = a.length - 1;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (a[parent] <= a[i]) break; // cha đã nhỏ hơn, dừng
      [a[parent], a[i]] = [a[i], a[parent]];
      i = parent;
    }
  }

  pop(): number | undefined {
    const a = this.data;
    if (a.length === 0) return undefined;
    const top = a[0];
    const last = a.pop()!;
    if (a.length > 0) {
      a[0] = last;
      let i = 0;
      while (true) {
        const l = 2 * i + 1;
        const r = l + 1;
        let smallest = i;
        if (l < a.length && a[l] < a[smallest]) smallest = l;
        if (r < a.length && a[r] < a[smallest]) smallest = r;
        if (smallest === i) break; // đã đúng vị trí
        [a[smallest], a[i]] = [a[i], a[smallest]];
        i = smallest;
      }
    }
    return top;
  }
}

// Top-K lớn nhất: giữ một min-heap đúng k phần tử
function topK(nums: number[], k: number): number[] {
  const heap = new MinHeap();
  for (const n of nums) {
    heap.push(n);
    if (heap.size > k) heap.pop(); // bỏ phần tử nhỏ nhất trong k + 1
  }
  const out: number[] = [];
  while (heap.size > 0) out.push(heap.pop()!);
  return out.reverse();
}

topK([5, 1, 9, 3, 7, 9, 2], 3); // [9, 9, 7]
```

Mẹo hơi ngược: muốn tìm k số **lớn nhất** thì dùng **min**-heap. Gốc của heap là số nhỏ nhất trong top hiện tại, gặp số lớn hơn thì đá nó ra. Mỗi thao tác `O(log k)`, tổng `O(n log k)`, tốt hơn sắp xếp cả mảng `O(n log n)` khi `k` nhỏ.

### Ước lượng độ phức tạp từ giới hạn `n`

Với bài có giới hạn thời gian khoảng 1–2 giây, mình dùng bảng thô này để biết cần nhắm tới độ phức tạp nào trước khi code:

| `n` tối đa | Độ phức tạp chấp nhận được |
| --- | --- |
| ≤ 20 | `O(2ⁿ)`, thử mọi tập con |
| ≤ 500 | `O(n³)` |
| ≤ 5.000 | `O(n²)` |
| ≤ 1.000.000 | `O(n log n)` hoặc `O(n)` |
| Lớn hơn nữa | `O(log n)` hoặc `O(1)`, thường là công thức toán |

Ý tưởng: máy chạy được cỡ vài chục tới vài trăm triệu phép tính đơn giản mỗi giây. Thay `n` vào và xem có vượt ngưỡng đó không.

### Quick sort và sort của V8

Quick sort xấu nhất `O(n²)` khi pivot luôn rơi vào phần tử nhỏ nhất hoặc lớn nhất, ví dụ chọn phần tử đầu trên mảng đã sắp xếp. Cách tránh: chọn pivot ngẫu nhiên hoặc lấy trung vị của ba phần tử.

V8 (Chrome, Node) không dùng quick sort cho `Array.prototype.sort`. Từ 2018 nó dùng **TimSort**, lai giữa merge sort và insertion sort, ổn định và rất nhanh với dữ liệu thực tế vốn hay có sẵn những đoạn đã sắp xếp.

### Đệ quy sâu trong JavaScript

Call stack của JavaScript có giới hạn, thường cỡ vài nghìn tới vài chục nghìn lần gọi tùy engine và kích thước mỗi frame. DFS đệ quy trên đồ thị một trăm nghìn đỉnh xếp thành chuỗi dài có thể làm tràn stack. Khi đó đổi sang DFS dùng stack tự quản lý (một mảng và vòng `while`). Đừng trông vào tail call optimization: chỉ Safari làm, V8 thì không.
:::

## Cách mình luyện

Mình bắt đầu lại bằng việc tự cài đặt stack, queue, binary search và heap bằng TypeScript, không nhìn tài liệu. Viết sai vài lần ở điều kiện biên là học được nhiều nhất.

Khi giải một bài, mình đi theo bốn bước:

1. Đọc giới hạn `n` trước để biết cần độ phức tạp nào.
2. Viết lời giải vét cạn (brute force) trước, cho chạy đúng đã.
3. Tìm chỗ nghẽn trong Big-O, thay bằng cấu trúc dữ liệu hoặc mẫu tư duy hợp hơn.
4. Thử trường hợp biên: mảng rỗng, một phần tử, phần tử trùng nhau, số âm, số rất lớn.

Bước 2 nghe thừa nhưng giúp mình rất nhiều. Có một bản chạy đúng thì bản tối ưu có cái để so kết quả.
