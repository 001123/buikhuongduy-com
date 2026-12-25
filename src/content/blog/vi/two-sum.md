---
title: "Two Sum: hiểu trọn từ brute force, hash map đến hai con trỏ và 3Sum"
seoTitle: "Two Sum trong DSA: từ brute force đến hash map và biến thể"
description: "Phân tích đầy đủ bài DSA Two Sum bằng TypeScript: cách hỏi rõ ràng buộc đề bài, brute force O(n²), one-pass hash map O(n), two pointers O(1) bộ nhớ, đo hiệu năng trên Node 22, các edge case dễ sai và mở rộng sang Two Sum II, 3Sum, Two Sum stream và k-Sum."
pubDate: 2026-12-24T22:00:00+07:00
category: dsa
tags: [dsa, algorithms, hash-table, two-pointers, typescript]
---

:::tldr
- Đề gốc: cho mảng số nguyên `nums` và số `target`, tìm hai chỉ số `i !== j` sao cho `nums[i] + nums[j] === target`.
- **Brute force**: hai vòng lặp lồng nhau (`j = i + 1`), `O(n²)` thời gian, `O(1)` bộ nhớ. Dùng làm mốc kiểm tra kết quả.
- **One-pass hash map (`Map`)**: đổi câu hỏi thành "đã gặp `complement = target - nums[i]` chưa?". Tra trước rồi mới `set`, đạt `O(n)` thời gian và `O(n)` bộ nhớ, tự tránh lỗi lấy cùng một phần tử hai lần.
- **Two pointers**: khi mảng **đã sắp xếp**, đặt hai con trỏ ở hai đầu để giải trong `O(n)` thời gian và `O(1)` bộ nhớ phụ.
- Với `n = 50.000` (worst case) trên Node 22: brute force mất ~1,5 giây, `Object.create(null)` mất ~28–39 ms, `Map` mất ~10–12 ms, còn two pointers trên mảng đã sắp xếp dưới 1 ms.
- Các biến thể hay hỏi tiếp trong phỏng vấn: trả về mọi cặp không trùng giá trị, **3Sum** (`O(n²)`), **Two Sum trên stream** (`add`/`find`), **k-Sum** và nhóm bài prefix sum như **Subarray Sum Equals K**.
:::

Trong bài [Căn bản DSA](/blog/dsa-fundamentals/), mình nhắc tới **Two Sum** chỉ trong khoảng mười dòng như một ví dụ nhanh về trade-off giữa thời gian và bộ nhớ. Thực tế thì đây là bài mở đầu của gần như mọi danh sách luyện thuật toán (LeetCode #1), và cũng là bài phỏng vấn thích dùng để mở rộng thêm 2–3 câu hỏi nối tiếp.

Người mới hay thuộc lòng 6 dòng dùng `Map` rồi chuyển bài khác. Tới lúc người phỏng vấn đổi đề một chút ("nếu mảng đã sắp xếp thì giảm bộ nhớ xuống `O(1)` được không?", "nếu cần trả về tất cả các cặp không trùng thì sao?", "mở rộng lên 3 số đi") thì lại khựng.

Bài này mình đi kỹ trọn vòng đời của Two Sum bằng TypeScript: từ cách đọc đề, ba cách giải chính, các edge case dễ vấp cho tới những biến thể thường gặp nhất. Toàn bộ đoạn code và số đo thời gian bên dưới đều đã chạy thử trên Node 22. Cần ôn nhanh thì bấm **TL;DR**, muốn xem phần tổng quát hóa lên **k-Sum** và lý do `Map` nhanh hơn plain object với số âm trong V8 thì chuyển sang **Mở rộng**.

## Đọc kỹ đề trước khi gõ dòng code đầu tiên

Đề kinh điển rất ngắn: cho mảng số nguyên `nums` và một số nguyên `target`, trả về hai chỉ số `[i, j]` (`i !== j`) sao cho `nums[i] + nums[j] === target`.

Nhưng trong phỏng vấn thật, đề ít khi ghi đủ mọi giả định. Trước khi lao vào viết code, mình luôn hỏi rõ vài điểm:

- **Mảng đã sắp xếp chưa?** Nếu rồi thì dùng two pointers ngay, khỏi tốn `O(n)` bộ nhớ cho hash map.
- **Cần trả về chỉ số (index) hay giá trị (value)?** Sắp xếp lại mảng sẽ làm mất chỉ số gốc, trừ khi bạn lưu kèm chỉ số ban đầu.
- **Có số âm, số `0`, và phần tử trùng lặp không?** Nếu có số âm, bạn không được phép bỏ qua các phần tử lớn hơn `target`.
- **Chắc chắn có đúng một cặp nghiệm, hay có thể không có hoặc có nhiều cặp?** Điều này quyết định kiểu trả về (`[number, number] | null` hay danh sách cặp).
- **Có được sửa trực tiếp mảng đầu vào (in-place) không?** Nếu không, mọi phép `sort` phải copy mảng trước.

Mỗi câu trả lời sẽ dẫn thẳng tới một thuật toán khác nhau:

```mermaid
flowchart TD
    A["Bài toán Two Sum"] --> B{"Mảng đã sắp xếp chưa?"}
    B -- "Có" --> C["Two pointers: O(n) time, O(1) space"]
    B -- "Chưa" --> D{"Cần tìm 1 cặp index hay mọi cặp giá trị?"}
    D -- "1 cặp index" --> E["One-pass Map: O(n) time, O(n) space"]
    D -- "Mọi cặp không trùng hoặc 3Sum / k-Sum" --> F["Sort + Two pointers: O(n log n) trở lên"]
    D -- "Dữ liệu đến liên tục (stream)" --> G["Class lưu Map tần suất hoặc Set tổng"]
```

## Cách 1: Brute force để làm mốc đúng

Cách thẳng tay nhất là thử mọi cặp chỉ số `(i, j)` với `i < j`:

```ts
function twoSumBruteForce(nums: number[], target: number): [number, number] | null {
  for (let i = 0; i < nums.length; i++) {
    for (let j = i + 1; j < nums.length; j++) {
      if (nums[i] + nums[j] === target) return [i, j];
    }
  }
  return null;
}

twoSumBruteForce([2, 7, 11, 15], 9); // [0, 1]
```

Điểm cần chú ý ở vòng lặp trong: `j` bắt đầu từ `i + 1`, thay vì `0`. Cách viết này giải quyết hai việc cùng lúc: không bao giờ cộng một phần tử với chính nó (`i === j`), và mỗi cặp chỉ bị kiểm tra một lần.

Số phép cộng tối đa là `n * (n - 1) / 2`, tức time complexity là `O(n²)` (bạn có thể xem lại cách rút gọn tổng này trong bài [Big O từ gốc](/blog/big-o-notation/)). Bộ nhớ phụ là `O(1)`.

Cách này chậm khi `n` lớn, nhưng lại rất có ích lúc tự luyện: mình hay dùng nó làm bản chuẩn (oracle) để sinh 500 mảng ngẫu nhiên và so kết quả với bản tối ưu.

## Cách 2: One-pass hash map `O(n)`

Lý do brute force chậm là vòng lặp trong làm đúng một việc lặp đi lặp lại: "trong phần còn lại của mảng có số `target - nums[i]` không?". Tìm tuyến tính trên mảng tốn `O(n)` mỗi lần.

Nếu đổi sang một `Map` lưu những số **đã đi qua** kèm chỉ số của nó, câu hỏi "đã gặp phần bù (`complement = target - nums[i]`) chưa?" chỉ còn `O(1)` trung bình:

```ts
function twoSum(nums: number[], target: number): [number, number] | null {
  const seen = new Map<number, number>(); // giá trị -> chỉ số
  for (let i = 0; i < nums.length; i++) {
    const complement = target - nums[i];
    const j = seen.get(complement);
    if (j !== undefined) return [j, i];
    seen.set(nums[i], i);
  }
  return null;
}

twoSum([3, 2, 4], 6); // [1, 2]
twoSum([3, 3], 6);    // [0, 1]
```

Thứ tự hai dòng `seen.get(...)` và `seen.set(...)` quan trọng hơn vẻ ngoài của nó. Hãy chạy tay với `nums = [3, 2, 4]`, `target = 6`:

| Bước (`i`) | `nums[i]` | `complement` (`6 - nums[i]`) | `seen` trước khi tra | Kết quả tra | `seen` sau bước |
| --- | --- | --- | --- | --- | --- |
| 0 | `3` | `3` | `{}` | `undefined` | `{ 3 -> 0 }` |
| 1 | `2` | `4` | `{ 3 -> 0 }` | `undefined` | `{ 3 -> 0, 2 -> 1 }` |
| 2 | `4` | `2` | `{ 3 -> 0, 2 -> 1 }` | `1` -> trả về `[1, 2]` | — |

Nếu bạn đảo ngược, gọi `seen.set(nums[i], i)` trước rồi mới `seen.get(complement)`, ngay ở bước `i = 0` với `nums[0] = 3` thì `complement` cũng là `3`, hàm sẽ trả về `[0, 0]`, dùng trùng một phần tử hai lần.

Còn khi input thực sự có hai số trùng nhau như `nums = [3, 3]`, `target = 6`:
- Ở `i = 0`: `seen` đang rỗng nên không thấy `3`, sau đó lưu `3 -> 0`.
- Ở `i = 1`: tra `3` thấy ngay chỉ số `0`, trả về `[0, 1]`.

Cũng vì vậy mà bản **one-pass** gọn hơn bản **two-pass** (duyệt một vòng để đổ hết vào `Map`, rồi duyệt vòng hai để tra). Bản two-pass vừa tốn thêm vòng lặp, vừa phải thêm điều kiện `j !== i`, lại dừng muộn hơn khi cặp nghiệm nằm gần đầu mảng.

Time complexity là `O(n)`, space complexity là `O(n)` trong worst case (khi cặp nghiệm nằm cuối mảng hoặc không tồn tại).

### Tại sao mình dùng `Map` thay vì plain object `{}`?

Trong TypeScript, nhiều người quen viết `const seen: Record<number, number> = {}`. Code vẫn chạy đúng trên hầu hết test cơ bản, nhưng có vài vấn đề mình từng phân tích trong bài [Cấu trúc dữ liệu trong TypeScript](/blog/data-structures-in-typescript/): key số của object bị ép sang string (`seen[-3]` thực chất là `seen["-3"]`), và các số âm không được V8 cất vào vùng mảng chỉ số nguyên nhanh. Phần đo bên dưới cho thấy sự chênh lệch khá rõ.

## Cách 3: Two pointers khi mảng đã sắp xếp

Giả sử đề cho thêm một điều kiện: `nums` đã sắp xếp tăng dần (đây chính là bài **Two Sum II**, LeetCode 167). Lúc này ta không cần `Map` nữa. Đặt `left` ở đầu mảng, `right` ở cuối mảng, rồi khép dần vào giữa:

```ts
function twoSumSorted(nums: number[], target: number): [number, number] | null {
  let left = 0;
  let right = nums.length - 1;
  while (left < right) {
    const sum = nums[left] + nums[right];
    if (sum === target) return [left, right];
    if (sum < target) left++; // tổng quá nhỏ, cần số lớn hơn bên trái
    else right--;             // tổng quá lớn, cần số nhỏ hơn bên phải
  }
  return null;
}

twoSumSorted([1, 3, 4, 6, 9, 11], 13); // [2, 4] vì 4 + 9 = 13
```

Vì sao bước `left++` hoặc `right--` chắc chắn không bỏ sót nghiệm?

Xét lúc `nums[left] + nums[right] < target`. Vì mảng tăng dần, `nums[right]` đã là số **lớn nhất** còn lại trong đoạn `[left..right]`. Ghép `nums[left]` với số lớn nhất mà tổng vẫn nhỏ hơn `target`, thì ghép `nums[left]` với bất kỳ phần tử nào đứng trước `right` đều còn nhỏ hơn nữa. Vậy `left` không thể tham gia vào bất kỳ cặp nghiệm nào trong đoạn hiện tại. Bỏ `left` đi là hoàn toàn an toàn.

Lập luận cho nhánh `sum > target` hoàn toàn đối xứng: `nums[right]` ghép với số nhỏ nhất còn lại (`nums[left]`) đã vượt `target`, nên bỏ `right` đi là an toàn.

Mỗi vòng lặp thu hẹp khoảng cách `right - left` đúng 1 đơn vị. Độ phức tạp là `O(n)` thời gian và `O(1)` bộ nhớ phụ.

Nếu mảng **chưa sắp xếp** mà bạn vẫn muốn dùng two pointers để lấy lại chỉ số gốc, bạn phải tạo mảng cặp `[value, originalIndex]` rồi sort. Khi đó thời gian là `O(n log n)` và bộ nhớ vẫn là `O(n)`, thua hẳn `Map`. Vậy nên với bài Two Sum gốc chưa sắp xếp, `Map` vẫn là lựa chọn tốt nhất. Sort + two pointers chỉ thật sự tỏa sáng ở các biến thể như tìm mọi cặp không trùng hoặc 3Sum.

## So sánh các cách giải và số đo thực tế trên Node 22

| Cách giải | Thời gian | Bộ nhớ phụ | Cần mảng đã sắp xếp | Trả về chỉ số gốc | Nên dùng khi |
| --- | --- | --- | --- | --- | --- |
| Brute force | `O(n²)` | `O(1)` | Không | Có | `n` rất nhỏ, hoặc làm bản đối chiếu test |
| One-pass `Map` | `O(n)` trung bình | `O(n)` | Không | Có | Bài Two Sum gốc, mảng chưa sắp xếp |
| Sort + Two pointers | `O(n log n)` | `O(n)` (nếu giữ index) hoặc `O(1)`\* | Tự sắp xếp | Phải lưu kèm index | Tìm mọi cặp giá trị không trùng, 3Sum, k-Sum |
| Two pointers | `O(n)` | `O(1)` | Có | Có | Input đã sắp xếp sẵn (Two Sum II) |

\* Nếu không cần giữ nguyên mảng gốc và chỉ trả về giá trị (cộng `O(log n)` stack của thuật toán sort tùy engine).

Mình chạy thử trên Node 22 với `n = 50.000`, mảng trộn số âm và số dương, đặt cặp nghiệm ở đúng hai vị trí cuối cùng (worst case):

| Cài đặt (`n = 50.000`, worst case) | Thời gian đo được |
| --- | --- |
| Brute force (`O(n²)`) | ~1.567 ms (~1,5 giây) |
| Sort cặp `[val, idx]` + two pointers (`O(n log n)`) | ~17–32 ms |
| Hash table bằng `Object.create(null)` (`O(n)`) | ~28–39 ms |
| One-pass `Map` (`O(n)`) | ~10–12 ms |
| Two pointers trên mảng đã sắp xếp (`O(n)`) | < 1 ms |

Con số giữa `Map` (~10–12 ms) và `Object.create(null)` (~28–39 ms) rất đáng để ý: cùng là `O(n)`, nhưng `Map` nhanh hơn gần 3 lần khi input có nhiều số âm. Còn two pointers trên mảng đã sắp xếp chạy dưới 1 ms vì không cấp phát bộ nhớ phụ và chỉ duyệt tuần tự trên mảng liền kề, rất hợp với CPU cache.

## Những edge case hay làm hỏng code

Trước khi nộp bài hoặc kết thúc phần code trong phỏng vấn, mình luôn tự rà lại danh sách này:

1. **Tự cộng chính mình (`nums = [3, 2, 4]`, `target = 6`):** kiểm tra `seen.get(complement)` trước khi `seen.set(nums[i], i)` để không trả về `[0, 0]`.
2. **Hai phần tử giống nhau tạo thành nghiệm (`nums = [3, 3]`, `target = 6`):** one-pass `Map` xử lý đúng và trả về `[0, 1]`. Nếu dùng `Set` thay vì `Map` khi chỉ cần trả `true/false`, thứ tự kiểm tra trước khi `add` vẫn y hệt.
3. **Số âm và số `0` (`nums = [-3, 4, 3, 90]`, `target = 0`):** tránh tối ưu kiểu `if (nums[i] > target) continue;`, vì một số lớn hơn `target` cộng với số âm vẫn ra đúng `target`.
4. **Phần tử trùng nhưng không phải đáp án (`nums = [1, 1, 5]`, `target = 6`):** `seen.set(1, 1)` ghi đè chỉ số `0` bằng `1`. Khi gặp `5`, hàm trả về `[1, 2]`, vẫn là một cặp hợp lệ. Chỉ cần lưu danh sách chỉ số `Map<number, number[]>` nếu đề yêu cầu trả về **mọi cặp chỉ số**.
5. **Mảng rỗng hoặc có 1 phần tử (`[]`, `[5]`):** vòng lặp không chạy hoặc chạy 1 lần rồi trả về `null`.
6. **Bẫy `sort()` trong JavaScript:** `[10, 2, -5].sort()` cho ra `[-5, 10, 2]` vì mặc định so sánh theo chuỗi. Luôn viết `.sort((a, b) => a - b)`.

## Các biến thể hay gặp tiếp theo trong phỏng vấn

Hiểu chắc Two Sum rồi thì phần lớn các bài follow-up đều mở ra theo cùng một khuôn.

### 1. Tìm tất cả các cặp giá trị không trùng lặp

Đề đổi sang: trả về **mọi cặp giá trị** `[a, b]` có tổng bằng `target`, không lặp lại cùng một cặp. Ví dụ `nums = [1, 5, 3, 3, 5, 1, 2, 4]`, `target = 6` phải trả về `[[1, 5], [2, 4], [3, 3]]`.

Lúc này sort + two pointers rất sạch vì các số giống nhau đứng cạnh nhau, nhảy qua phần tử trùng chỉ mất hai dòng `while`:

```ts
function twoSumAllPairs(nums: number[], target: number): [number, number][] {
  const sorted = [...nums].sort((a, b) => a - b);
  const pairs: [number, number][] = [];
  let left = 0;
  let right = sorted.length - 1;

  while (left < right) {
    const sum = sorted[left] + sorted[right];
    if (sum === target) {
      pairs.push([sorted[left], sorted[right]]);
      left++;
      right--;
      // bỏ qua giá trị trùng để không đẩy lại cùng một cặp
      while (left < right && sorted[left] === sorted[left - 1]) left++;
      while (left < right && sorted[right] === sorted[right + 1]) right--;
    } else if (sum < target) {
      left++;
    } else {
      right--;
    }
  }
  return pairs;
}

twoSumAllPairs([1, 5, 3, 3, 5, 1, 2, 4], 6); // [[1, 5], [2, 4], [3, 3]]
```

### 2. 3Sum (`a + b + c === target`)

Đây là bước nối thẳng từ `twoSumAllPairs`. Sắp xếp mảng trước, sau đó cố định phần tử đầu `sorted[i]`, rồi giải Two Sum trên đoạn `[i + 1 .. n - 1]` với mục tiêu mới là `target - sorted[i]`:

```ts
function threeSum(nums: number[], target = 0): [number, number, number][] {
  const sorted = [...nums].sort((a, b) => a - b);
  const out: [number, number, number][] = [];

  for (let i = 0; i < sorted.length - 2; i++) {
    if (i > 0 && sorted[i] === sorted[i - 1]) continue; // bỏ trùng số đầu
    if (sorted[i] + sorted[i + 1] + sorted[i + 2] > target) break; // cắt nhánh sớm

    let left = i + 1;
    let right = sorted.length - 1;
    const need = target - sorted[i];

    while (left < right) {
      const sum = sorted[left] + sorted[right];
      if (sum === need) {
        out.push([sorted[i], sorted[left], sorted[right]]);
        left++;
        right--;
        while (left < right && sorted[left] === sorted[left - 1]) left++;
        while (left < right && sorted[right] === sorted[right + 1]) right--;
      } else if (sum < need) {
        left++;
      } else {
        right--;
      }
    }
  }
  return out;
}

threeSum([-1, 0, 1, 2, -1, -4]); // [[-1, -1, 2], [-1, 0, 1]]
```

Độ phức tạp thời gian là `O(n²)` (phần sort `O(n log n)` nhỏ hơn `O(n²)` nên bị bỏ đi). Dòng cắt nhánh sớm `sorted[i] + sorted[i + 1] + sorted[i + 2] > target` không đổi Big-O worst case, nhưng giúp thoát vòng lặp ngay khi ba số nhỏ nhất còn lại đã vượt `target`.

### 3. Two Sum trên dữ liệu stream (`add` và `find`)

Biến thể thiết kế cấu trúc dữ liệu (LeetCode 170): viết một class hỗ trợ hai thao tác `add(value)` và `find(target)`.

Ở đây có một trade-off rõ rệt tùy tỉ lệ đọc/ghi:

- **Ghi nhiều, đọc ít (`add` `O(1)`, `find` `O(n)`):** lưu bảng tần suất `Map<number, number>`. Khi `find(target)`, duyệt các key và kiểm tra phần bù `need = target - num`. Lưu ý trường hợp `need === num` thì tần suất phải từ `2` trở lên.
- **Đọc nhiều, ghi ít (`add` `O(n)`, `find` `O(1)`):** mỗi lần `add(x)`, cộng `x` với mọi số đã có rồi bỏ vào `Set` các tổng hợp lệ. Lúc `find(target)` chỉ cần `sums.has(target)`, nhưng bộ nhớ có thể phình tới `O(n²)`.

Bản ghi nhanh (`add` `O(1)`) thường an toàn hơn về bộ nhớ:

```ts
class TwoSumStream {
  private freq = new Map<number, number>();

  add(value: number): void {
    this.freq.set(value, (this.freq.get(value) ?? 0) + 1);
  }

  find(target: number): boolean {
    for (const [num, count] of this.freq) {
      const need = target - num;
      if (need === num) {
        if (count >= 2) return true;
      } else if (this.freq.has(need)) {
        return true;
      }
    }
    return false;
  }
}

const stream = new TwoSumStream();
stream.add(3);
stream.add(1);
stream.find(6); // false, mới có một số 3
stream.add(3);
stream.find(6); // true, 3 + 3 = 6
```

### 4. Ý tưởng "tra phần bù" trong Subarray Sum Equals K

Mình thích chỉ ra mối liên hệ này vì nhiều bạn học riêng lẻ mà không thấy chúng là cùng một mẫu.

Bài toán: đếm số mảng con liên tiếp (subarray) có tổng đúng bằng `k` (LeetCode 560). Gọi `prefix[i]` là tổng từ đầu mảng tới vị trí `i`. Tổng đoạn `(j..i]` bằng `k` khi và chỉ khi:

```
prefix[i] - prefix[j] = k   <=>   prefix[j] = prefix[i] - k
```

Đúng y công thức tra phần bù của Two Sum, chỉ thay phần tử đơn lẻ bằng `prefix` và lưu số lần xuất hiện thay vì chỉ số:

```ts
function subarraySum(nums: number[], k: number): number {
  const countByPrefix = new Map<number, number>([[0, 1]]); // tổng rỗng ban đầu bằng 0
  let prefix = 0;
  let total = 0;
  for (const n of nums) {
    prefix += n;
    total += countByPrefix.get(prefix - k) ?? 0;
    countByPrefix.set(prefix, (countByPrefix.get(prefix) ?? 0) + 1);
  }
  return total;
}

subarraySum([1, 2, 3], 3); // 2 ([1, 2] và [3])
```

Tương tự, với bài **Two Sum IV trên BST** (cây tìm kiếm nhị phân), bạn cũng có thể dùng `Set` tra phần bù khi duyệt DFS (`O(n)` thời gian, `O(n)` bộ nhớ), hoặc dùng hai iterator inorder xuôi và ngược để mô phỏng two pointers trên BST với `O(h)` bộ nhớ (`h` là chiều cao cây).

## Vài fun fact giúp nhớ lâu cách giải Two Sum

Mình thấy nhớ công thức hay bị quên sau vài tuần, còn nhớ mấy góc nhìn nhỏ dưới đây thì đi phỏng vấn gần như không bao giờ lúng túng.

### 1. Bắt tay từng người vs nhìn bảng điểm danh

Bài brute force kiểm tra `n * (n - 1) / 2` cặp chính là bài toán "bắt tay" quen thuộc (handshake lemma): một phòng có `n` người, ai cũng bắt tay tất cả những người còn lại đúng một lần.

Với `n = 50.000` ở phần đo trên, số cái bắt tay là **1.249.975.000** (gần 1,25 tỷ lần cộng). Khi đổi sang `Map`, bạn đổi luật chơi: mỗi người bước vào phòng chỉ nhìn lên bảng xem "nửa kia" của mình đã có tên chưa, chưa có thì ghi tên mình vào rồi đi tiếp. Tối đa đúng **50.000 lần nhìn bảng**, ít hơn gần **25.000 lần** so với bắt tay từng đôi một.

### 2. Mẹo đổi câu hỏi từ "2 ẩn" về "1 ẩn"

Khi đọc đề "tìm 2 số có tổng bằng `target`", phản xạ tự nhiên là đi ghép cặp, thế là ra ngay 2 vòng lặp.

Chỉ cần đổi câu hỏi một chút: đứng ở số hiện tại `nums[i]`, bạn thực ra đang đi tìm **đúng 1 số duy nhất** đã biết trước giá trị là `target - nums[i]`. Trong DSA, hễ bài toán rút được từ "ghép 2 thứ chưa biết" xuống "kiểm tra 1 giá trị cụ thể đã xuất hiện chưa", phản xạ đầu tiên nên là **hash table (`Map` / `Set`)**. Cũng cùng mẹo này mà bạn nhận ra ngay bài `Subarray Sum Equals K` ở trên.

### 3. Two pointers thực chất là đi bậc thang trên một ma trận `n × n`

Nhiều người nhớ máy móc "tổng nhỏ thì tăng `left`, tổng lớn thì giảm `right`" rồi hay quên lý do nó đúng. Thử vẽ bảng tổng `nums[r] + nums[c]` của mảng đã sắp xếp `[1, 3, 4, 6, 9, 11]` (chỉ xét phần `r < c`), với `target = 13`:

```
      c=1   3   4   6   9  11
r=1 |   .   4   5   7  10 [12]  12 < 13 -> bỏ cả hàng r=1
r=3 |   .   .   7   9 [12][14]  14 > 13 -> bỏ cột c=11; 12 < 13 -> bỏ hàng r=3
r=4 |   .   .   .  10 [13] 15   13 === 13 -> tìm thấy (4 + 9)
r=6 |   .   .   .   .  15  17
r=9 |   .   .   .   .   .  20
```

Mọi hàng đều tăng từ trái sang phải, mọi cột đều tăng từ trên xuống dưới. Bắt đầu ở góc trên bên phải `(left = 0, right = n - 1)`: tổng nhỏ hơn `13` thì mọi ô bên trái trong hàng đó còn nhỏ hơn nữa, bỏ nguyên cả hàng (`left++`). Tổng lớn hơn `13` thì mọi ô bên dưới trong cột đó còn lớn hơn nữa, bỏ nguyên cả cột (`right--`).

Mỗi bước `O(1)` gạch bỏ trọn một hàng hoặc một cột, nên đi tối đa `n` bước thay vì dò hết `n²` ô. Điểm thú vị: đây cũng chính là thuật toán **staircase search** để tìm một số trong ma trận 2D đã sắp xếp theo hàng và cột (LeetCode 240). Nắm xong Two Sum có sắp xếp là bạn nắm luôn bài ma trận đó.

### 4. Thêm đúng 1 số là chạm "tường" của khoa học máy tính (3SUM conjecture)

Two Sum từ `O(n²)` tụt một phát xuống `O(n)` nhờ `Map`. Nhiều bạn học tới **3Sum** (`O(n²)`) sẽ tự hỏi: "dùng thêm `Map` hay cấu trúc nào đó để ép 3Sum xuống `O(n log n)` được không?".

Câu trả lời ngắn gọn là **đừng cố tìm**. Trong lý thuyết độ phức tạp có một giả thuyết nổi tiếng gọi là **3SUM conjecture**: giới nghiên cứu tin rằng bài 3Sum tổng quát không có thuật toán nào chạy nhanh hơn `O(n²)` theo kiểu bậc nhỏ hơn (`O(n^(2 - ε))`). Phải tới năm 2014, Grønlund và Pettie mới chứng minh được cách giảm xuống hơi dưới `n²` một chút bằng hệ số logarit (`O(n² / (log n / log log n)^(2/3))`), vốn chỉ mang ý nghĩa lý thuyết. Vậy nên trong phỏng vấn, đưa 3Sum về `O(n²)` là bạn đã chạm trần thực tế rồi.

:::advanced
### Tổng quát hóa lên k-Sum (`O(n^(k-1))`)

Nếu người phỏng vấn hỏi tiếp **4Sum** hoặc **k-Sum**, ý tưởng vẫn là đệ quy giảm `k` về bài toán cơ sở `k = 2` (two pointers trên mảng đã sắp xếp). Ở mỗi mức đệ quy, mình thêm một điều kiện cắt nhánh đơn giản: nếu `k` số nhỏ nhất cộng lại đã lớn hơn `remTarget`, hoặc `k` số lớn nhất cộng lại vẫn nhỏ hơn `remTarget`, thì bỏ luôn nhánh đó.

```ts
function kSum(nums: number[], target: number, k: number): number[][] {
  const sorted = [...nums].sort((a, b) => a - b);

  function solve(start: number, remK: number, remTarget: number): number[][] {
    const res: number[][] = [];
    const n = sorted.length;
    if (start >= n || remK < 2 || n - start < remK) return res;

    // cắt nhánh sớm dựa vào giá trị nhỏ nhất và lớn nhất trong đoạn còn lại
    if (sorted[start] * remK > remTarget || sorted[n - 1] * remK < remTarget) return res;

    if (remK === 2) {
      let left = start;
      let right = n - 1;
      while (left < right) {
        const sum = sorted[left] + sorted[right];
        if (sum === remTarget) {
          res.push([sorted[left], sorted[right]]);
          left++;
          right--;
          while (left < right && sorted[left] === sorted[left - 1]) left++;
          while (left < right && sorted[right] === sorted[right + 1]) right--;
        } else if (sum < remTarget) {
          left++;
        } else {
          right--;
        }
      }
      return res;
    }

    for (let i = start; i <= n - remK; i++) {
      if (i > start && sorted[i] === sorted[i - 1]) continue;
      for (const tail of solve(i + 1, remK - 1, remTarget - sorted[i])) {
        res.push([sorted[i], ...tail]);
      }
    }
    return res;
  }

  return solve(0, k, target);
}

kSum([1, 0, -1, 0, -2, 2], 0, 4);
// [[-2, -1, 1, 2], [-2, 0, 0, 2], [-1, 0, 0, 1]]
```

Thời gian chạy là `O(n^(k-1))` (với `k = 2` cộng thêm bước sort là `O(n log n)`, từ `k = 3` trở lên phần đệ quy lấn át). Độ sâu call stack là `O(k)`.

### Vì sao `Map` nhanh hơn `{}` với số âm trong V8?

Trong kết quả đo ở trên với `n = 50.000`, `Object.create(null)` chậm hơn `Map` gần 3 lần. Nguyên nhân nằm ở cách V8 lưu thuộc tính của object:

- Với chỉ số nguyên không âm nhỏ (`0, 1, 2...`), V8 lưu vào **elements backing store** (mảng số nguyên), đọc ghi khá nhanh.
- Khi gặp key âm (`-1`, `-7`) hoặc số quá lớn, JavaScript ép chúng thành **string** (`"-1"`, `"-7"`). V8 phải chuyển chúng sang **properties dictionary** (hash table cho string key), tốn thêm chi phí chuyển đổi số sang chuỗi ở mỗi lần `get`/`set` lẫn băm chuỗi.
- Ngược lại, `Map` nhận trực tiếp `number` làm key mà không chuyển sang string, đồng thời dùng bảng băm có thứ tự (ordered hash table) tối ưu cho thao tác thêm/tra liên tục.

Một chi tiết nhỏ nữa: `Map` so sánh key theo **SameValueZero**, nên `-0` và `+0` được coi là cùng một key, khớp đúng với phép cộng số học trong Two Sum.

### Tràn số nguyên (integer overflow) và `Number.MAX_SAFE_INTEGER`

Nếu bạn từng giải Two Sum bằng Java hay C++, bạn sẽ quen cảnh `nums[i] + nums[j]` tràn `int` 32-bit (vượt `2^31 - 1`), nên đôi khi phải ép kiểu sang `long`.

JavaScript không bị tràn 32-bit vì `number` là số thực dấu phẩy động 64-bit (IEEE-754), biểu diễn chính xác mọi số nguyên trong khoảng `-(2^53 - 1)` đến `2^53 - 1` (`Number.MAX_SAFE_INTEGER` ≈ `9 × 10^15`). Với các bài DSA thông thường (`|nums[i]| ≤ 10^9`), `nums[i] + nums[j]` hoàn toàn nằm trong vùng an toàn. Chỉ khi làm việc với số nguyên 64-bit thật (ví dụ ID kiểu snowflake hoặc bài số học rất lớn vượt `2^53 - 1`), bạn mới cần đổi sang `BigInt`.
:::

## Cách trình bày Two Sum trong phỏng vấn

Nếu gặp bài này (hoặc một bài có lõi là Two Sum) trong buổi phỏng vấn, mình thường đi đúng 4 nhịp ngắn gọn:

1. Hỏi lại 2–3 ràng buộc quan trọng nhất: mảng đã sắp xếp chưa, có số trùng/âm không, trả về index hay value.
2. Nêu nhanh brute force `O(n²)` / `O(1)` để chốt hiểu đúng đề, không cần mất thời gian code bản này trừ khi người phỏng vấn muốn.
3. Chuyển thẳng sang giải pháp phù hợp: one-pass `Map` nếu chưa sắp xếp, two pointers nếu đã sắp xếp. Giải thích rõ lý do tra trước rồi mới chèn (với `Map`) hoặc bất biến bỏ được đầu mút (với two pointers).
4. Tự chạy tay qua ít nhất hai case: một case bình thường và một case biên như `[3, 2, 4], 6` hoặc `[3, 3], 6` rồi mới chốt xong.

Nếu bạn đang ôn lại toàn bộ nền tảng DSA theo hệ thống, có thể xem thêm [Căn bản DSA](/blog/dsa-fundamentals/), [Big O từ gốc](/blog/big-o-notation/) và [Cấu trúc dữ liệu trong TypeScript](/blog/data-structures-in-typescript/).
