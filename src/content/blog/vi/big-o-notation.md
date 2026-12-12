---
title: "Big O từ gốc: cách tự tính độ phức tạp và nói nó ra trong phỏng vấn"
seoTitle: "Big O là gì? Cách tính độ phức tạp thời gian và bộ nhớ"
description: "Giải thích Big O cho lập trình viên: biến trong Big O do ai đặt, các quy tắc rút gọn, đọc độ phức tạp từ vòng lặp, trực giác về log n, best/average/worst case, space complexity, amortized và chi phí ẩn trong JavaScript, kèm code TypeScript đã đo thử."
pubDate: 2026-12-06T12:00:00+07:00
category: dsa
tags: [dsa, algorithms, big-o, complexity, typescript]
---

:::tldr
- **Big O** mô tả số bước (hoặc lượng bộ nhớ) **tăng thế nào** khi input lớn lên. Nó không đo giây.
- Biến là do bạn đặt: `n` thường là độ dài mảng, nhưng hai input độc lập thì phải có hai biến, ví dụ `O(n + m)`.
- Hai quy tắc rút gọn: bỏ hằng số (`O(5n)` = `O(n)`), giữ số hạng lớn nhất (`O(n² + n)` = `O(n²)`). Không được gộp hai biến khác nhau.
- Đọc code: các khối nối tiếp thì **cộng**, vòng lặp lồng nhau thì **nhân**. Vòng trong chạy từ `i` tới `n` vẫn là `O(n²)`.
- `O(log n)` xuất hiện khi mỗi bước bỏ đi một **tỉ lệ** của input (chia đôi). Một tỷ phần tử chỉ cần khoảng 30 bước.
- Khi chỉ được nói một con số, nói **worst case**. Average case đáng nhắc khi nó khác hẳn (quick sort, hash table).
- Space complexity tính bộ nhớ phụ, **kể cả call stack** của đệ quy. Không tính input, thường không tính output.
- Trong JavaScript, `includes`, `indexOf`, `slice`, spread `[...]` và `shift()` đều là `O(n)`. Đặt chúng trong vòng lặp là có ngay `O(n²)`.
:::

Bài [Căn bản DSA](/blog/dsa-fundamentals/) có một bảng Big-O để tra nhanh. Bảng đó đủ để nhận ra `O(n log n)` nhanh hơn `O(n²)`, nhưng chưa đủ để tự tính độ phức tạp (time complexity, space complexity) cho đoạn code của chính mình, hay giải thích nó trơn tru khi người phỏng vấn hỏi "độ phức tạp của cách này là bao nhiêu, tại sao?".

Bài này đi sâu vào đúng phần đó. Mọi đoạn code đều là TypeScript, đã chạy trên Node 22, và các con số thời gian là mình đo trên máy thật. Muốn ôn nhanh thì bấm **TL;DR**, muốn đọc phần định nghĩa toán và các chi phí ẩn thì chọn **Mở rộng**.

## Trước Big O: thế nào là một thuật toán đúng

Thuật toán là một chuỗi bước nhận input và trả về output. Trong bài tập và phỏng vấn, mình ngầm hiểu thêm hai điều kiện:

1. **Deterministic** (tất định): cùng một input thì luôn ra cùng output.
2. **Correct** với mọi **valid input** (input hợp lệ), không chỉ ví dụ trong đề.

Điều kiện thứ hai hay bị quên hơn. Ví dụ tìm giá rẻ nhất trong danh sách giá sản phẩm:

```ts
function findCheapestBuggy(prices: number[]): number {
  let min = 0; // lỗi: 0 đã nhỏ hơn mọi giá dương
  for (const p of prices) if (p < min) min = p;
  return min;
}

findCheapestBuggy([120, 45, 80]); // 0, sai
```

Không giá nào nhỏ hơn `0`, nên hàm luôn trả về `0`. Sửa bằng cách khởi tạo từ chính dữ liệu:

```ts
function findCheapest(prices: number[]): number {
  let min = prices[0]; // lấy phần tử đầu làm mốc
  for (const p of prices) if (p < min) min = p;
  return min;
}

findCheapest([120, 45, 80]); // 45
```

Hàm này giả định mảng không rỗng. Đó là một phần của "valid input", và khi phỏng vấn mình nói rõ giả định đó ra trước khi code. Đúng rồi mới tới chuyện nhanh hay chậm.

## Biến trong Big O là do bạn đặt

Big O là một hàm toán học, và biến của hàm do người phân tích chọn. Quy tắc duy nhất: biến phải là thứ **thay đổi giữa các input** và **ảnh hưởng tới số bước**.

Với `findCheapest`, thứ thay đổi là số lượng giá. Gọi nó là `n`, vòng lặp chạy `n` lần, nên thời gian là `O(n)`. Chữ `n` chỉ là quy ước. Bạn gọi là `k` hay `soLuongGia` cũng không sai, chỉ là người đọc sẽ phải dừng lại một nhịp.

Khi có hai input độc lập, dùng hai biến. Ví dụ tìm các tag chung giữa hai bài viết:

```ts
function sharedTagsSlow(a: string[], b: string[]): string[] {
  return a.filter((tag) => b.includes(tag)); // includes duyệt cả mảng b
}

function sharedTags(a: string[], b: string[]): string[] {
  const inB = new Set(b); // O(m) để dựng Set
  return a.filter((tag) => inB.has(tag)); // O(n) lần tra, mỗi lần O(1)
}
```

Gọi `n = a.length` và `m = b.length`. Bản chậm là `O(n·m)`. Bản dùng `Set` là `O(n + m)`. Viết `O(n²)` cho bản chậm là sai, vì hai mảng có thể lệch nhau rất xa: `a` có 3 phần tử, `b` có một triệu.

Một vài lựa chọn biến hay gặp:

| Input | Biến thường dùng |
| --- | --- |
| Một mảng hoặc chuỗi | `n` là độ dài |
| Ma trận (matrix), lưới (grid) | `r` hàng, `c` cột (hoặc `m × n`) |
| Đồ thị (graph) | `V` đỉnh (vertex), `E` cạnh (edge) |
| Danh sách chuỗi | `n` chuỗi, `L` độ dài chuỗi dài nhất |
| Một con số `n` | Chính giá trị `n` (ví dụ vòng lặp tới `n`) |

Còn một giả định ngầm: mỗi phép cộng, nhân, so sánh số nguyên được tính là `O(1)`, dù số càng lớn thì phép tính càng tốn. Với `number` trong JavaScript (tối đa 64 bit) giả định này ổn. Với `BigInt` thì không, phần Mở rộng có số đo.

## Hai quy tắc rút gọn

### Bỏ hằng số

`O(3n)`, `O(n / 2)` và `O(1000n)` đều viết là `O(n)`.

Lý do: Big O hỏi "khi `n` tăng gấp đôi thì sao?". Thuật toán A tốn `n` bước, B tốn `5n` bước. Gấp đôi `n` thì cả hai cùng tốn gấp đôi. Gấp mười thì cả hai gấp mười. B chậm hơn A năm lần ở mọi kích thước, nhưng **dáng tăng** (growth rate) của hai đường giống hệt nhau. Big O chỉ quan tâm cái dáng đó.

### Giữ số hạng lớn nhất (dominant term)

`O(n² + 100n + 5000)` viết là `O(n²)`. Khi `n = 10`, số `5000` chiếm phần lớn. Khi `n = 1.000.000` thì `n²` là một nghìn tỷ, còn `100n + 5000` chỉ khoảng một trăm triệu, tức chưa tới 0,01%. Big O xét lúc `n` tiến tới vô cùng, nên số hạng nhỏ bị bỏ.

Thứ tự "lớn" để biết bỏ cái nào: `1 < log n < n < n log n < n² < n³ < 2ⁿ < n!`.

Lưu ý: quy tắc này chỉ áp dụng cho **cùng một biến**. `O(n + m)` giữ nguyên cả hai, vì không biết cái nào lớn hơn. Chỉ khi đề cho sẵn `m ≤ n` thì mới được rút thành `O(n)`.

### `O(1)` không có nghĩa là nhanh

`O(1)` nghĩa là số bước không phụ thuộc kích thước input. Một hàm luôn chạy đúng 5 triệu bước vẫn là `O(1)`. Nó ổn định, nhưng có thể chậm hơn một hàm `O(n)` với mọi `n` bạn thực sự gặp.

## Đọc độ phức tạp từ code

Phần lớn code đời thường chỉ cần hai phép: **nối tiếp thì cộng, lồng nhau thì nhân**.

```ts
function report(orders: number[], refunds: number[]): void {
  let total = 0;
  for (const o of orders) total += o; // O(n)
  for (const o of orders) if (o > 1000) console.log("đơn lớn", o); // O(n)
  for (const r of refunds) total -= r; // O(m)
  console.log(total); // O(1)
}
```

Tổng là `O(n + n + m + 1)` = `O(2n + m)` = `O(n + m)`.

### Vòng lặp lồng nhau

Hai vòng lặp cùng chạy hết mảng là `O(n · n)` = `O(n²)`. Trường hợp đáng để ý hơn là vòng trong phụ thuộc vòng ngoài, ví dụ đếm mọi cặp `(i, j)` với `i < j`:

```ts
function countPairs(n: number): number {
  let count = 0;
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) count++; // vòng trong ngắn dần
  }
  return count;
}

countPairs(1000); // 499500
```

Vòng trong chạy `n − 1` lần, rồi `n − 2`, ..., rồi `0`. Tổng là `(n − 1) + (n − 2) + ... + 1 = n(n − 1) / 2`. Khai triển ra `n²/2 − n/2`, bỏ hằng số và số hạng nhỏ còn `O(n²)`. Con số `499500` ở trên khớp đúng công thức với `n = 1000`.

Nhiều người thấy vòng trong "chỉ chạy một nửa" rồi đoán `O(n log n)`. Một nửa của `n²` vẫn là `n²`.

### Vòng lặp có giới hạn cố định

```ts
function stamp(items: number[]): number {
  let s = 0;
  for (const x of items) {
    for (let k = 0; k < 100_000; k++) s += x; // luôn 100.000 lần, không phụ thuộc n
  }
  return s;
}
```

Vòng trong chạy 100.000 lần bất kể input, nên mỗi lượt vòng ngoài là `O(1)`. Cả hàm là `O(n)`. Trên máy mình, với 1.000 phần tử, một vòng lặp cộng đơn giản xong trong chưa tới 0,1 ms, còn hàm `stamp` mất khoảng 63 ms. Cùng là `O(n)`, chậm hơn hàng trăm lần. Phần "lý thuyết và thực tế" ở cuối bài nói tiếp chuyện này.

## Trực giác về `O(log n)`

Logarit là phép ngược của lũy thừa: `log₂ n` là số lần phải nhân 2 để ra `n`, cũng là **số lần chia đôi `n` cho tới khi còn 1**.

```ts
function halvings(n: number): number {
  let steps = 0;
  while (n > 1) {
    n = Math.floor(n / 2); // mỗi bước bỏ đi một nửa
    steps++;
  }
  return steps;
}

halvings(1_000_000); // 19
halvings(1_000_000_000); // 29
```

Input tăng một nghìn lần mà số bước chỉ thêm 10. Đó là lý do binary search (tìm kiếm nhị phân) trên một tỷ phần tử chỉ mất khoảng 30 lần so sánh.

Dấu hiệu nhận ra `O(log n)`: mỗi bước, phần việc còn lại **bị chia theo một tỉ lệ** (một nửa, một phần ba...), chứ không bớt đi một lượng cố định. Bớt 1 mỗi bước là `O(n)`. Chia đôi mỗi bước là `O(log n)`.

Ngoài binary search, `log n` còn xuất hiện ở:

- Chiều cao cây cân bằng (balanced tree: BST cân bằng, heap): đi từ gốc xuống lá mất `O(log n)`.
- Số chữ số của một số: số `n` có khoảng `log₁₀ n` chữ số, nên vòng lặp tách từng chữ số là `O(log n)`.
- Lũy thừa nhanh (fast exponentiation): tính `base^exp` bằng cách chia đôi số mũ.

```ts
function power(base: number, exp: number): number {
  let result = 1;
  while (exp > 0) {
    if (exp % 2 === 1) result *= base; // số mũ lẻ: nhân thêm một lần base
    base *= base; // bình phương cơ số
    exp = Math.floor(exp / 2); // số mũ giảm một nửa
  }
  return result;
}

power(3, 13); // 1594323, chỉ 4 vòng lặp thay vì 13 phép nhân
```

Cơ số (base) của logarit không quan trọng trong Big O. `log₂ n` và `log₁₀ n` chỉ khác nhau một hằng số (`log₂ n ≈ 3,32 · log₁₀ n`), và hằng số thì bị bỏ. Nên người ta viết gọn `O(log n)`.

`O(n log n)` là `n` lần một việc `O(log n)`, hoặc `log n` tầng mà mỗi tầng xử lý `n` phần tử. Merge sort là ví dụ của kiểu thứ hai: chia đôi mảng `log n` lần, mỗi tầng trộn lại tổng cộng `n` phần tử.

## Best, average và worst case

Cùng một thuật toán, input khác nhau có thể cho số bước rất khác nhau. Linear search (tìm tuyến tính) là ví dụ dễ thấy nhất:

```ts
function linearSearch(items: number[], target: number): number {
  for (let i = 0; i < items.length; i++) {
    if (items[i] === target) return i; // tìm thấy thì dừng sớm
  }
  return -1;
}
```

- **Best case**: phần tử cần tìm nằm ở đầu, 1 bước, `O(1)`.
- **Average case**: trung bình nằm ở giữa, `n/2` bước, vẫn là `O(n)`.
- **Worst case**: nằm cuối hoặc không có, `n` bước, `O(n)`.

Khi chỉ được nói một con số, nói **worst case**. Đừng bao giờ dùng best case để mô tả một thuật toán: bubble sort có best case `O(n)` trên mảng đã sắp xếp, nhưng không ai gọi nó là thuật toán `O(n)`.

Average case đáng nhắc khi nó khác hẳn worst case và là thứ bạn gặp hằng ngày:

| Thuật toán | Average | Worst | Khi nào chạm worst |
| --- | --- | --- | --- |
| Tra `Map` / `Set` | `O(1)` | `O(n)` | Quá nhiều key đụng độ (hash collision) |
| Quick sort | `O(n log n)` | `O(n²)` | Pivot tệ liên tục |
| Chèn vào BST không cân bằng | `O(log n)` | `O(n)` | Chèn dữ liệu đã sắp xếp |

Khi phỏng vấn mà nói "tra `Map` là `O(1)`", mình nói thêm "trung bình". Câu đó cho người nghe thấy mình biết có worst case.

## Space complexity: tính những gì

Space complexity là bộ nhớ **phụ** (auxiliary space) thuật toán cấp thêm, tính theo kích thước input. Theo quy ước chung:

- **Không tính input.** Mảng được truyền vào đã tồn tại trước khi hàm chạy.
- **Thường không tính output**, trừ khi người hỏi muốn tính. Trả về mảng kết quả `n` phần tử là bắt buộc, nó không nói lên gì về thuật toán.
- **Có tính call stack.** Đây là chỗ hay bị bỏ sót.

Đảo ngược mảng in-place (tại chỗ) chỉ cần hai biến chỉ số, nên là `O(1)` bộ nhớ:

```ts
function reverseInPlace(arr: number[]): void {
  let i = 0;
  let j = arr.length - 1;
  while (i < j) {
    [arr[i], arr[j]] = [arr[j], arr[i]]; // đổi chỗ hai đầu
    i++;
    j--;
  }
}
```

Tính tổng bằng đệ quy thì trông như không cấp gì, nhưng mỗi lần gọi để lại một frame trên call stack cho tới khi chạm đáy:

```ts
function sumRecursive(arr: number[], i = 0): number {
  if (i === arr.length) return 0;
  return arr[i] + sumRecursive(arr, i + 1); // n frame chồng lên nhau
}

sumRecursive(new Array(200_000).fill(1)); // RangeError: Maximum call stack size exceeded
```

`n` frame là `O(n)` bộ nhớ. Trên Node 22, mảng 200.000 phần tử đã làm tràn stack. Viết bằng vòng lặp thì vẫn `O(n)` thời gian nhưng chỉ `O(1)` bộ nhớ.

Một bẫy nữa là `slice` trong đệ quy. Bản binary search này trông gọn:

```ts
function containsSlice(sorted: number[], target: number): boolean {
  if (sorted.length === 0) return false;
  const mid = Math.floor(sorted.length / 2);
  if (sorted[mid] === target) return true;
  return sorted[mid] < target
    ? containsSlice(sorted.slice(mid + 1), target) // slice chép nửa mảng: O(n)
    : containsSlice(sorted.slice(0, mid), target);
}
```

Mỗi lần `slice` chép nửa mảng còn lại. Tổng số phần tử bị chép là `n/2 + n/4 + ...` ≈ `n`, nên thời gian thành `O(n)`, chậm ngang linear search. Bộ nhớ cũng là `O(n)`. Bản đúng giữ hai chỉ số `lo` và `hi` trên mảng gốc, được `O(log n)` thời gian và `O(1)` bộ nhớ.

## Độ phức tạp của đệ quy

Với hàm đệ quy, mình vẽ cây lời gọi trong đầu và hỏi hai câu: **mỗi lời gọi sinh ra mấy lời gọi con**, và **cây sâu bao nhiêu tầng**.

Fibonacci viết thẳng theo định nghĩa sinh 2 lời gọi con, sâu `n` tầng, nên số lời gọi cỡ `2ⁿ`:

```ts
let calls = 0;
function fib(n: number): number {
  calls++;
  return n < 2 ? n : fib(n - 1) + fib(n - 2); // mỗi lời gọi sinh hai lời gọi con
}

fib(30); // calls = 2.692.537
```

Gần 2,7 triệu lời gọi để tính số thứ 30. Lý do là cùng một giá trị bị tính lại rất nhiều lần: `fib(28)` được gọi từ cả `fib(30)` lẫn `fib(29)`. Ghi nhớ kết quả (memoization) thì mỗi giá trị chỉ tính một lần:

```ts
function fibMemo(n: number, memo = new Map<number, number>()): number {
  if (n < 2) return n;
  const cached = memo.get(n);
  if (cached !== undefined) return cached; // đã tính rồi thì trả luôn
  const value = fibMemo(n - 1, memo) + fibMemo(n - 2, memo);
  memo.set(n, value);
  return value;
}

fibMemo(50); // 12586269025
```

Thời gian còn `O(n)`, bộ nhớ `O(n)` cho `Map` cộng call stack. Đổi bộ nhớ lấy thời gian, đúng ý đã nói trong bài Căn bản DSA. Đây cũng là cửa ngõ vào dynamic programming (quy hoạch động).

## Chi phí ẩn (hidden cost) trong JavaScript

Phần này mình thấy hữu ích nhất khi review code frontend. Một dòng code ngắn không có nghĩa là `O(1)`. Những hàm sau đều duyệt hoặc chép cả mảng:

| Thao tác | Chi phí |
| --- | --- |
| `arr.includes(x)`, `indexOf`, `find`, `some` | `O(n)` |
| `arr.slice()`, `[...arr]`, `Array.from(arr)` | `O(n)` |
| `arr.shift()`, `arr.unshift(x)`, `splice` ở đầu | `O(n)` |
| `Object.keys(obj)`, `Object.entries(obj)` | `O(số key)` |
| `JSON.stringify(obj)`, `structuredClone(obj)` | `O(kích thước dữ liệu)` |
| `arr.sort()` | `O(n log n)` lần so sánh |
| `str.split("")`, `str + str2` | `O(độ dài chuỗi)` |

Đặt một trong số đó vào vòng lặp là `O(n)` thành `O(n²)`. Hai mẫu mình gặp nhiều nhất:

```ts
// Dedupe (khử trùng lặp) bằng includes: O(n²)
function dedupeSlow(items: number[]): number[] {
  const out: number[] = [];
  for (const x of items) if (!out.includes(x)) out.push(x); // includes duyệt cả out
  return out;
}

// Spread trong reduce: mỗi vòng chép lại cả mảng tích lũy, O(n²)
function doubleAllSlow(items: number[]): number[] {
  return items.reduce<number[]>((acc, x) => [...acc, x * 2], []);
}
```

Số đo trên Node 22:

| Việc | Cách chậm | Cách nhanh |
| --- | --- | --- |
| Dedupe 50.000 số | `includes`: ~670 ms | `new Set(items)`: ~2,5 ms |
| Nhân đôi 20.000 số trong `reduce` | `[...acc, x]`: ~1.150 ms | `acc.push(x)`: ~0,8 ms |

Cả hai cách chậm đều trông "functional" và gọn gàng. Với 50 phần tử thì không ai thấy. Khi dữ liệu thật lên vài chục nghìn dòng (bảng admin, danh sách log, kết quả search), UI đứng hình hơn một giây.

## Lý thuyết và thực tế

Big O cho biết dáng tăng. Nó không cho biết đoạn code nào nhanh hơn ở kích thước bạn đang có. Một vài điều mình rút ra:

- **Hằng số vẫn quan trọng khi `n` nhỏ.** Hàm `stamp` ở trên là `O(n)` nhưng chậm hơn vòng lặp thường hàng trăm lần. Insertion sort `O(n²)` thắng merge sort với mảng vài chục phần tử, nên TimSort của V8 dùng insertion sort cho các đoạn ngắn.
- **Bộ nhớ liền kề (contiguous memory) nhanh hơn trên thực tế.** Duyệt mảng nhanh hơn duyệt linked list (danh sách liên kết) cùng `O(n)`, vì CPU đọc trước được các ô kế tiếp vào cache.
- **Đo trước khi tối ưu.** Big O giúp loại sớm những cách chắc chắn không chạy nổi. Còn giữa hai cách cùng độ phức tạp, chỉ đo mới biết.
- **Dùng giới hạn `n` của đề để đoán độ phức tạp cần đạt.** Bảng ước lượng nằm trong phần Mở rộng của bài [Căn bản DSA](/blog/dsa-fundamentals/).

## Nói độ phức tạp khi phỏng vấn

Khi ôn phỏng vấn, mình nhận ra hiểu rồi vẫn chưa đủ, phải nói ra được gọn gàng. Mình dùng khuôn này:

1. **Đặt biến**: "Gọi `n` là số đơn hàng, `m` là số người dùng."
2. **Chỉ ra phần tốn nhất**: "Vòng lặp chính chạy `n` lần, mỗi lần tra `Map` mất `O(1)` trung bình."
3. **Kết luận cả hai**: "Nên thời gian là `O(n + m)`, bộ nhớ `O(m)` cho cái `Map`."
4. **Nêu trade-off (đánh đổi) nếu có**: "Nếu không được dùng thêm bộ nhớ thì sắp xếp rồi dùng two pointers (hai con trỏ), `O(n log n)` thời gian."

Người phỏng vấn hỏi độ phức tạp chủ yếu để xem bạn hiểu code mình vừa viết, hay chỉ nhớ lời giải. Bước 1 và 2 là phần chứng minh điều đó.

## Tự kiểm tra

Thử đoán trước khi xem đáp án bên dưới.

```ts
// A
function a(n: number): number {
  let s = 0;
  for (let i = 1; i < n; i *= 3) s++;
  return s;
}

// B
function b(grid: number[][]): number {
  let s = 0;
  for (const row of grid) for (const cell of row) s += cell;
  return s;
}

// C
function c(words: string[]): string[] {
  return [...words].sort(); // so sánh hai chuỗi tốn O(L)
}

// D
function d(nums: number[]): boolean {
  for (let i = 0; i < nums.length; i++) {
    if (nums.indexOf(nums[i]) !== i) return true;
  }
  return false;
}
```

Đáp án:

- **A**: `O(log n)` thời gian. `i` nhân 3 mỗi bước, nên chạy `log₃ n` lần. Cơ số không quan trọng.
- **B**: `O(r · c)` với `r` hàng, `c` cột. Viết `O(n²)` chỉ đúng khi lưới vuông và bạn đã nói rõ `n` là gì.
- **C**: `O(n log n · L)` thời gian, `O(n)` bộ nhớ cho bản sao (cộng bộ nhớ phụ của thuật toán sort). Quên `L` là lỗi phổ biến khi sắp xếp chuỗi.
- **D**: `O(n²)` worst case vì `indexOf` nằm trong vòng lặp. Best case là `O(1)` khi hai phần tử đầu trùng nhau, nhưng như đã nói, không dùng best case để mô tả.

:::advanced
### O, Ω và Θ

Theo định nghĩa toán, `f(n) = O(g(n))` nghĩa là có hằng số `c > 0` và `n₀` sao cho `f(n) ≤ c · g(n)` với mọi `n ≥ n₀`. Tức `g` là **upper bound** (chặn trên). Theo định nghĩa này, linear search cũng "là" `O(n²)`, chỉ là chặn trên quá lỏng.

- `Ω(g(n))` là lower bound (chặn dưới): `f(n) ≥ c · g(n)` khi `n` đủ lớn.
- `Θ(g(n))` là tight bound (chặn chặt): vừa `O` vừa `Ω`.

Trong giới lập trình, "Big O" thường được dùng với nghĩa của `Θ`: tight bound chặt nhất mình chứng minh được. Khi người ta nói "merge sort là `O(n log n)`", ý họ là `Θ(n log n)`. Biết sự khác biệt này đủ để trả lời nếu bị hỏi, còn khi giao tiếp thì cứ dùng `O` như mọi người.

Một hiểu lầm hay gặp: worst/best case và `O`/`Ω` là hai trục khác nhau. "Worst case" chọn **input nào**. `O`/`Ω`/`Θ` mô tả **hàm số bước** của input đó. Quick sort có worst case là `Θ(n²)` và average case là `Θ(n log n)`.

### Amortized: chứng minh `push` là `O(1)`

Bài Căn bản DSA đã nói `push` vào dynamic array (mảng động) là amortized `O(1)`. Đây là lý do cụ thể. Giả sử mảng bắt đầu với capacity (sức chứa) 1 và gấp đôi mỗi khi đầy. Sau `n` lần `push`, các lần chép xảy ra khi kích thước là 1, 2, 4, ..., tới lũy thừa của 2 lớn nhất dưới `n`. Tổng số phần tử bị chép là `1 + 2 + 4 + ... < 2n`. Chia đều cho `n` lần `push`, mỗi lần tốn chưa tới 2 lần chép thêm: hằng số.

Mình mô phỏng để kiểm tra:

```ts
function copiesForPushes(pushes: number, grow: (cap: number) => number): number {
  let capacity = 1;
  let size = 0;
  let copies = 0;
  for (let k = 0; k < pushes; k++) {
    if (size === capacity) {
      copies += size; // chép toàn bộ sang vùng nhớ mới
      capacity = grow(capacity);
    }
    size++;
  }
  return copies;
}

copiesForPushes(1_000_000, (c) => c * 2); // 1.048.575, khoảng 1,05 lần chép mỗi push
copiesForPushes(1_000_000, (c) => c + 1000); // 499.501.000, khoảng 500 lần chép mỗi push
```

Tăng theo **tỉ lệ** (nhân đôi) cho amortized `O(1)`. Tăng theo **lượng cố định** (thêm 1000 ô) cho amortized `O(n)`, vì số lần chép tỉ lệ với `n²/1000`. Đây là cùng một ý với `log n` ở trên: tỉ lệ khác hẳn lượng cố định.

Amortized khác average case. Average case lấy trung bình trên **các input khác nhau** và có thể gặp xui. Amortized là đảm bảo cho **cả chuỗi thao tác** trên bất kỳ input nào: `n` lần `push` luôn tốn tổng `O(n)`.

### Định lý thợ (Master theorem), bản rút gọn

Với hàm divide and conquer (chia để trị) có dạng `T(n) = a · T(n / b) + O(nᵈ)` (chia thành `a` subproblem (bài toán con) kích thước `n/b`, tốn `nᵈ` để chia và gộp):

- `a < bᵈ`: `O(nᵈ)`, phần gộp lấn át.
- `a = bᵈ`: `O(nᵈ log n)`.
- `a > bᵈ`: `O(n^(log_b a))`, số subproblem lấn át.

Merge sort: `a = 2`, `b = 2`, `d = 1`, rơi vào trường hợp giữa, ra `O(n log n)`. Binary search: `a = 1`, `b = 2`, `d = 0`, cũng trường hợp giữa, ra `O(log n)`. Bản `containsSlice` ở trên có `d = 1` vì `slice` tốn `O(n)`: `a = 1 < 2¹`, ra `O(n)`, khớp với phân tích bằng tay.

### `BigInt` không phải `O(1)`

Giả định "phép tính số là `O(1)`" vỡ với số lớn tùy ý. Mình đo phép nhân `BigInt` trên Node 22:

| Số chữ số | Một phép nhân |
| --- | --- |
| 10.000 | ~0,1 ms |
| 100.000 | ~1,4 ms |

Số chữ số tăng 10 lần, thời gian tăng khoảng 14 lần. Nếu thuật toán của bạn cộng dồn `BigInt` lớn dần trong vòng lặp (ví dụ tính giai thừa của 10.000), độ phức tạp thật cao hơn số vòng lặp nhiều.
:::

## Đọc tiếp

- [Căn bản DSA](/blog/dsa-fundamentals/): bảng độ phức tạp của các cấu trúc và giải thuật phổ biến, 5 mẫu tư duy giải bài.
- [Cấu trúc dữ liệu trong TypeScript](/blog/data-structures-in-typescript/): tự cài đặt từng cấu trúc và xem độ phức tạp của chúng đến từ đâu.

Cách mình luyện phần này rất đơn giản: mỗi bài LeetCode hay HackerRank giải xong, mình viết một dòng độ phức tạp thời gian và bộ nhớ vào comment, kèm lý do. Sau vài chục bài, việc nói nó ra trong phỏng vấn tự nhiên hơn hẳn.
