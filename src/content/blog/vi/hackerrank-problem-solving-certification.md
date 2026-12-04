---
title: "Chứng chỉ Problem Solving HackerRank: 4 kỹ thuật cần nắm cho Basic và Intermediate"
seoTitle: "Chứng chỉ Problem Solving HackerRank: 4 kỹ thuật cần nắm"
description: "Ghi chép sau khi đạt hai chứng chỉ Problem Solving của HackerRank (Basic, Intermediate): bốn kỹ thuật thuật toán hay gặp, mỗi kỹ thuật một bài luyện tự viết kèm lời giải TypeScript, cách ước lượng độ phức tạp từ giới hạn đề và checklist trước khi nộp."
pubDate: 2026-12-04T16:00:00+07:00
tags: [dsa, algorithms, hackerrank, certification, interview]
---

:::tldr
- HackerRank có hai chứng chỉ Problem Solving: **Basic** và **Intermediate**. Mỗi bài thi mình gặp có hai câu, chấm tự động bằng bộ test ẩn, trong đó có test rất lớn để bắt lời giải chậm.
- **Basic:** sắp xếp rồi tham lam (greedy), và cửa sổ trượt kích thước cố định (sliding window).
- **Intermediate:** thao tác bit kết hợp đếm tần suất, và cấu trúc dữ liệu đếm theo tiền tố (Fenwick Tree).
- Đọc giới hạn `n` trước khi code. `n` cỡ trăm nghìn thì `O(n²)` gần như chắc chắn quá thời gian.
- Trước khi nộp: kiểu số đủ lớn (tràn số là lỗi hay gặp nhất), trường hợp biên, và đúng định dạng output.
:::

Sau [ba chứng chỉ SQL](/blog/hackerrank-sql-certification/), mình thi tiếp mảng Problem Solving của HackerRank. Lý do vẫn như cũ: mình đang nhắm cả vị trí Fullstack lẫn Frontend, và nhiều vòng phỏng vấn vẫn có bài thuật toán. Một chứng chỉ có link xác thực là bằng chứng gọn hơn câu "mình có luyện LeetCode".

Mình đạt cả hai cấp:

- [Problem Solving (Basic)](https://www.hackerrank.com/certificates/9bb5fe2b48eb)
- [Problem Solving (Intermediate)](https://www.hackerrank.com/certificates/55ccd6df0a48)

Bài viết này **không chép lại đề thi**. Đề thuộc về HackerRank, và chép đề ra chỉ làm hỏng giá trị của chứng chỉ cho người thi sau. Thay vào đó, mình tách ra bốn kỹ thuật mà bài thi kiểm tra, và tự viết một bài luyện cho mỗi kỹ thuật. Mình nộp bài bằng C, nhưng code trong bài viết bằng TypeScript cho dễ đọc. Mọi ví dụ đều đã được chạy thử.

Chọn **TL;DR** ở trên nếu chỉ cần ôn nhanh. **Mở rộng** có thêm phần chứng minh và vài biến thể khó hơn.

## Bài thi trông như thế nào

Bài thi làm trên trình duyệt, có giới hạn thời gian, chọn được ngôn ngữ. Mỗi câu cho mô tả, giới hạn đầu vào, một hàm cần hoàn thành và vài ca mẫu. Bấm **Run** để chạy ca mẫu, bấm **Submit** để chấm với bộ test ẩn.

Khác với SQL, bộ test ẩn ở đây không chỉ kiểm tra đúng sai mà còn kiểm tra **tốc độ**. Lời giải vét cạn thường qua hết ca mẫu rồi trượt ở mấy test cuối vì quá thời gian. Nên thói quen quan trọng nhất mình rút ra là: đọc phần giới hạn trước, chọn độ phức tạp, rồi mới nghĩ thuật toán.

| `n` tối đa | Độ phức tạp chấp nhận được (ước lượng) |
| --- | --- |
| ~ 20 | `O(2ⁿ)`, `O(n!)` với `n` rất nhỏ |
| ~ 5.000 | `O(n²)` |
| ~ 100.000 – 1.000.000 | `O(n log n)` hoặc `O(n)` |
| Giá trị phần tử nhỏ (vài nghìn) | Có thể duyệt theo **giá trị** thay vì theo phần tử |

Dòng cuối là gợi ý mình thấy hay bị bỏ qua nhất. Khi đề cho giá trị nằm trong một khoảng nhỏ, đó thường là lời nhắc đếm tần suất.

## Basic, kỹ thuật 1: sắp xếp rồi tham lam

Dạng bài: phải chọn thứ tự hoặc cách ghép cặp để tổng chi phí nhỏ nhất. Vét cạn mọi hoán vị là `O(n!)`, nên câu hỏi thật sự là: **sắp xếp theo tiêu chí nào thì cách làm tham lam đúng?**

Bài luyện: một quầy giao dịch phục vụ lần lượt `n` khách, khách thứ `i` cần `t[i]` phút. Thời gian chờ của một khách là tổng thời gian phục vụ những người đứng trước. Sắp xếp thứ tự để **tổng thời gian chờ** nhỏ nhất, trả về tổng đó.

```ts
function minTotalWait(durations: number[]): number {
  const sorted = [...durations].sort((a, b) => a - b);
  let elapsed = 0;
  let totalWait = 0;
  for (const t of sorted) {
    totalWait += elapsed; // this customer waited for everyone before them
    elapsed += t;
  }
  return totalWait;
}

minTotalWait([5, 1, 3]); // 5
```

| Thứ tự phục vụ | Thời gian chờ từng khách | Tổng |
| --- | --- | --- |
| 5, 1, 3 (như đầu vào) | 0, 5, 6 | 11 |
| 1, 3, 5 (tăng dần) | 0, 1, 4 | 5 |

Phục vụ việc ngắn trước, vì thời gian của mỗi khách bị cộng vào thời gian chờ của tất cả những người đứng sau.

Hai chỗ dễ sai trong JavaScript:

- `arr.sort()` không truyền hàm so sánh sẽ sắp theo chuỗi: `[10, 9, 1].sort()` ra `[1, 10, 9]`. Luôn viết `(a, b) => a - b`.
- `sort` sửa mảng tại chỗ. Nếu hàm gọi còn dùng mảng gốc, sao chép trước như trên.

Cái khó của dạng này không phải code, mà là tin được rằng tham lam đúng. Mình dùng một mẹo: thử đổi chỗ hai phần tử kề nhau trong kết quả, và kiểm tra xem tổng có tăng không. Nếu đổi chỗ bất kỳ cặp "sai thứ tự" nào cũng không làm kết quả tốt hơn, sắp xếp là đủ. Phần **Mở rộng** viết lại lập luận này cho chặt.

## Basic, kỹ thuật 2: cửa sổ trượt kích thước cố định

Dạng bài: tìm một đoạn liên tiếp dài đúng `k` (trong mảng hoặc chuỗi) tốt nhất theo một tiêu chí: tổng lớn nhất, nhiều ký tự thỏa điều kiện nhất, v.v. Tính lại từng đoạn từ đầu là `O(n·k)`. Cửa sổ trượt chỉ cập nhật phần thay đổi, còn `O(n)`.

Bài luyện: mảng `steps` là số bước chân mỗi ngày. Tìm đoạn `k` ngày liên tiếp có tổng bước lớn nhất. Nếu nhiều đoạn bằng nhau, lấy đoạn bắt đầu sớm nhất. Trả về chỉ số bắt đầu và tổng.

```ts
function bestWindow(steps: number[], k: number): [start: number, total: number] {
  let sum = 0;
  for (let i = 0; i < k; i++) sum += steps[i];

  let best = sum;
  let start = 0;
  for (let i = k; i < steps.length; i++) {
    sum += steps[i] - steps[i - k]; // add the new day, drop the oldest one
    if (sum > best) {
      best = sum;
      start = i - k + 1;
    }
  }
  return [start, best];
}

bestWindow([3, 8, 2, 9, 4, 7, 1], 3); // [3, 20]
```

| Cửa sổ (chỉ số) | Giá trị | Tổng |
| --- | --- | --- |
| 0–2 | 3, 8, 2 | 13 |
| 1–3 | 8, 2, 9 | 19 |
| 2–4 | 2, 9, 4 | 15 |
| 3–5 | 9, 4, 7 | **20** |
| 4–6 | 4, 7, 1 | 12 |

Chi tiết nhỏ nhưng hay mất điểm: `sum > best` (không phải `>=`) mới giữ được đoạn **sớm nhất** khi có nhiều đoạn bằng nhau. Đề hay quy định cách phá hòa, và test ẩn kiểm tra đúng chỗ đó.

Với chuỗi, cấu trúc giữ nguyên. Thay tổng bằng một bộ đếm: ký tự đi vào cửa sổ thì cộng, ký tự rời cửa sổ thì trừ. Đừng quên các trường hợp biên: `k` bằng độ dài mảng, hoặc không có đoạn nào thỏa điều kiện thì đề yêu cầu trả về gì.

## Intermediate, kỹ thuật 3: thao tác bit và đếm tần suất

Dạng bài: đếm số cặp `(i, j)` với `i < j` thỏa một điều kiện về bit. Duyệt mọi cặp là `O(n²)`, quá chậm khi `n` lớn. Nhưng khi giá trị phần tử nằm trong khoảng nhỏ, ta có thể **gom các phần tử theo giá trị** (hoặc theo một đặc trưng của giá trị) rồi đếm theo nhóm.

Mẹo bit đáng thuộc nhất: `x & (x - 1)` xóa bit 1 thấp nhất của `x`, ví dụ `12 (1100)` thành `8 (1000)`. Từ đó suy ra được nhiều thứ, như đếm số bit 1 ở bài dưới.

Bài luyện: cho mảng số nguyên không âm. Đếm số cặp `i < j` mà `arr[i]` và `arr[j]` có **cùng số bit 1** trong biểu diễn nhị phân.

```ts
function popcount(x: number): number {
  let count = 0;
  while (x > 0) {
    x &= x - 1; // each step removes one set bit
    count++;
  }
  return count;
}

function samePopcountPairs(arr: number[]): number {
  const freq = new Array(32).fill(0);
  for (const x of arr) freq[popcount(x)]++;

  let pairs = 0;
  for (const c of freq) pairs += (c * (c - 1)) / 2; // choose 2 from the same group
  return pairs;
}

samePopcountPairs([3, 5, 6, 8, 1, 7]); // 4
```

| Giá trị | Nhị phân | Số bit 1 |
| --- | --- | --- |
| 3 | 011 | 2 |
| 5 | 101 | 2 |
| 6 | 110 | 2 |
| 8 | 1000 | 1 |
| 1 | 001 | 1 |
| 7 | 111 | 3 |

Nhóm 2 bit có 3 phần tử, cho `3·2/2 = 3` cặp. Nhóm 1 bit có 2 phần tử, cho 1 cặp. Tổng 4. Từ `O(n²)` xuống `O(n)`.

Ý tưởng tổng quát: khi không thể duyệt mọi cặp phần tử, hãy tìm một "nhóm" sao cho điều kiện chỉ phụ thuộc vào nhóm, rồi đếm theo nhóm. Nhóm có thể là chính giá trị, số dư khi chia, hay số bit 1 như ở đây. Số nhóm nhỏ thì phép đếm rẻ, dù `n` lớn đến đâu.

Lỗi mình suýt mắc ở dạng này: **tràn số**. Số cặp có thể lên tới khoảng `n²/2`. Với `n` cỡ trăm nghìn, con số đó vượt xa giới hạn `int` 32 bit. Trong C phải dùng `long long` và nhân với `1LL` trước khi nhân hai `int`. JavaScript dùng số thực 64 bit nên an toàn tới `2⁵³`, nhưng các phép bit (`&`, `|`, `>>`) lại ép về 32 bit có dấu. Đừng dùng phép bit trên số lớn.

## Intermediate, kỹ thuật 4: Fenwick Tree (Binary Indexed Tree)

Dạng bài: duyệt mảng từ trái sang phải, tại mỗi phần tử cần hỏi "trong các phần tử đã gặp, có bao nhiêu cái nhỏ hơn hoặc bằng `x`". Hỏi bằng cách duyệt lại là `O(n²)`. Fenwick Tree trả lời câu hỏi tiền tố và nhận cập nhật đều trong `O(log n)`.

Ý tưởng chính: mảng `tree` đánh chỉ số từ 1, ô `i` lưu tổng của một đoạn kết thúc tại `i`, độ dài đoạn bằng bit 1 thấp nhất của `i` (`i & -i`).

- **Cập nhật** tại `i`: cộng vào ô `i`, rồi nhảy lên `i += i & -i`.
- **Truy vấn tiền tố** `1..i`: cộng ô `i`, rồi nhảy xuống `i -= i & -i`.

Bài luyện kinh điển: đếm **số nghịch thế**, tức số cặp `i < j` mà `arr[i] > arr[j]`. Giá trị là số nguyên từ 1 đến `maxValue`.

```ts
function countInversions(arr: number[], maxValue: number): number {
  const tree = new Array(maxValue + 1).fill(0);
  const add = (i: number) => {
    for (; i <= maxValue; i += i & -i) tree[i]++;
  };
  const countUpTo = (i: number) => {
    let s = 0;
    for (; i > 0; i -= i & -i) s += tree[i];
    return s;
  };

  let inversions = 0;
  arr.forEach((x, seen) => {
    inversions += seen - countUpTo(x); // earlier elements greater than x
    add(x);
  });
  return inversions;
}

countInversions([3, 1, 4, 1, 5, 2], 5); // 6
```

| Bước | `x` | Đã gặp | ≤ `x` trong số đó | Lớn hơn `x` |
| --- | --- | --- | --- | --- |
| 0 | 3 | 0 | 0 | 0 |
| 1 | 1 | 1 | 0 | 1 |
| 2 | 4 | 2 | 2 | 0 |
| 3 | 1 | 3 | 1 | 2 |
| 4 | 5 | 4 | 4 | 0 |
| 5 | 2 | 5 | 2 | 3 |

Tổng 6. Ba điều mình luôn kiểm tra khi dùng Fenwick:

1. **Chỉ số bắt đầu từ 1.** Nếu giá trị có thể bằng 0, dịch tất cả lên 1. Gọi `add(0)` sẽ lặp vô hạn vì `0 & -0` bằng 0.
2. **Giá trị lớn thì nén tọa độ.** Nếu giá trị tới `10⁹`, sắp xếp các giá trị khác nhau rồi thay mỗi giá trị bằng thứ hạng của nó.
3. **"Nhỏ hơn" hay "nhỏ hơn hoặc bằng".** `countUpTo(x)` tính cả giá trị bằng `x`. Muốn "nhỏ hơn hẳn" thì gọi `countUpTo(x - 1)`.

:::advanced
### Vì sao sắp xếp là đủ: lập luận đổi chỗ

Với bài quầy giao dịch, giả sử trong một thứ tự tối ưu có hai khách kề nhau A rồi B với `t[A] > t[B]`. Đổi chỗ hai người:

- Mọi người đứng trước và sau cặp này có thời gian chờ không đổi, vì tổng thời gian của cặp vẫn vậy.
- Trước khi đổi, B chờ thêm `t[A]`. Sau khi đổi, A chờ thêm `t[B]`. Vì `t[B] < t[A]`, tổng giảm.

Vậy thứ tự tối ưu không thể có cặp kề nhau nào bị "ngược". Không có cặp kề nào ngược nghĩa là mảng đã tăng dần. Đây là **exchange argument**, cách chứng minh chuẩn cho phần lớn bài tham lam: giả sử lời giải tối ưu "lệch" khỏi thứ tự tham lam ở đâu đó, rồi chỉ ra rằng sửa chỗ lệch không bao giờ làm kết quả tệ đi.

### Cửa sổ trượt kích thước thay đổi

Cửa sổ cố định chỉ là bước đầu. Biến thể khó hơn: tìm đoạn **ngắn nhất** có tổng ít nhất `S` (với số không âm). Dùng hai con trỏ: mở rộng bên phải cho đến khi đủ, rồi co bên trái đến khi vừa hết đủ.

```ts
function shortestWithSum(arr: number[], target: number): number {
  let left = 0;
  let sum = 0;
  let best = Infinity;
  for (let right = 0; right < arr.length; right++) {
    sum += arr[right];
    while (sum >= target) {
      best = Math.min(best, right - left + 1);
      sum -= arr[left++];
    }
  }
  return best === Infinity ? 0 : best;
}
```

Mỗi phần tử vào và ra cửa sổ đúng một lần, nên vẫn là `O(n)` dù có vòng `while` lồng bên trong. Cách này chỉ đúng khi số không âm: có số âm thì co trái chưa chắc làm tổng giảm.

### Fenwick Tree hay Segment Tree

Fenwick gọn hơn nhiều (vài dòng), nhưng chỉ hợp với phép toán có nghịch đảo như cộng: tổng đoạn `[l, r]` bằng `prefix(r) − prefix(l − 1)`. Cần min/max theo đoạn, hoặc cập nhật cả đoạn một lúc, thì Segment Tree (có lazy propagation) linh hoạt hơn. Trong giờ thi, mình chọn Fenwick khi đề chỉ cần đếm hoặc cộng theo tiền tố.

### Viết bằng C: những thứ JavaScript làm hộ

Mình chọn C vì quen hồi đi học và chạy nhanh. Đổi lại phải tự lo vài thứ:

- Đọc đầu vào: template HackerRank đã có sẵn hàm đọc, đừng sửa phần đó.
- `qsort` cần hàm so sánh. Viết `return a - b;` có thể tràn với số lớn, an toàn hơn là `return (a > b) - (a < b);`.
- Mảng lớn khai báo trong hàm có thể làm tràn stack. Dùng `malloc`/`calloc`, hoặc khai báo ngoài hàm.
- Biến đếm và biến tổng dùng `long long` ngay từ đầu.
:::

## Checklist mình dùng trước khi bấm Submit

1. Đọc giới hạn `n` và khoảng giá trị. Độ phức tạp của mình có qua được không?
2. Kiểu số: tổng, số cặp, tích có thể vượt 32 bit không?
3. Trường hợp biên: mảng một phần tử, mọi phần tử bằng nhau, giá trị 0, `k` bằng `n`.
4. Phá hòa: khi nhiều đáp án bằng nhau, đề muốn cái nào (sớm nhất, nhỏ nhất)?
5. Hàm có được phép sửa mảng đầu vào không? Sắp xếp tại chỗ có ảnh hưởng gì không?
6. Chạy ca mẫu, rồi tự viết thêm một ca nhỏ tính tay được. Nếu kịp, viết một lời giải vét cạn và so kết quả trên vài mảng ngẫu nhiên nhỏ.
7. Trả về đúng kiểu và đúng định dạng. Không để lại `console.log`/`printf` gỡ lỗi.

## Tự luyện thêm

| Biến thể | Kỹ thuật |
| --- | --- |
| Xếp lịch `n` việc có hạn chót để độ trễ lớn nhất là nhỏ nhất | Sắp theo hạn chót tăng dần |
| Đoạn dài `k` có nhiều số chẵn nhất | Cửa sổ trượt với bộ đếm |
| Đếm cặp có tổng chia hết cho 60 | Tần suất theo `x % 60` |
| Đếm cặp số có cùng chữ số đầu tiên | Tần suất theo chữ số đầu |
| Với mỗi phần tử, đếm số phần tử bên phải nhỏ hơn nó | Fenwick, duyệt từ phải sang trái |

## Hai chứng chỉ này có đáng không

Với mình thì có. Phần lớn công việc frontend hằng ngày không cần Fenwick Tree, và mình không giả vờ là có. Nhưng ôn cho bài thi buộc mình quay lại thói quen đọc giới hạn, ước lượng độ phức tạp và nghĩ về trường hợp biên trước khi code. Đó cũng là thứ người phỏng vấn muốn thấy khi đưa một bài thuật toán.

Nó không thay được kinh nghiệm thiết kế hệ thống hay làm sản phẩm thật. Nhưng cùng với [ba chứng chỉ SQL](/blog/hackerrank-sql-certification/), giờ mình có năm link xác thực để gắn vào CV, và mỗi cái đều có bài ghi chép đi kèm.
