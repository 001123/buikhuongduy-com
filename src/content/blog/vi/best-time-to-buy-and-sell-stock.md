---
title: "Best Time to Buy and Sell Stock (LeetCode 121): từ một lượt duyệt O(1) bộ nhớ đến Kadane và state-machine DP"
seoTitle: "LeetCode 121: giải Best Time to Buy and Sell Stock bằng TS"
description: "Giải trọn vẹn bài DSA Best Time to Buy and Sell Stock (LeetCode 121) bằng TypeScript: brute force O(n²), one-pass prefix min O(n) / O(1), trả về ngày mua bán, mối liên hệ với Kadane (LC 53), benchmark Node 22, fun fact và mở rộng sang LC 122, LC 714, LC 309 và LC 188."
pubDate: 2026-12-26T13:30:00+07:00
category: dsa
tags: [dsa, algorithms, greedy, dynamic-programming, typescript]
---

:::tldr
- Đề gốc (LeetCode 121): cho mảng `prices` là giá cổ phiếu theo từng ngày, chọn **1 ngày mua** và **1 ngày bán sau đó** (`buy < sell`) để lợi nhuận lớn nhất. Nếu không có lãi thì trả về `0`.
- **Brute force**: thử mọi cặp ngày `buy < sell`, `O(n²)` thời gian, `O(1)` bộ nhớ. Dùng làm bản chuẩn kiểm tra kết quả.
- **One-pass prefix minimum**: đi qua mảng đúng một lượt, giữ giá thấp nhất từng thấy (`minPrice`) và lợi nhuận tốt nhất (`best`). Đạt **`O(n)` thời gian và `O(1)` bộ nhớ**, không cần `Map` hay mảng phụ.
- **Mối liên hệ với Kadane (LC 53)**: chuyển mảng giá sang mảng chênh lệch từng ngày `prices[i] - prices[i - 1]`, bài toán thành tìm mảng con liên tiếp có tổng lớn nhất.
- Đo trên Node 22 với `n = 50.000`: brute force mất ~2,85 giây, Kadane có cấp phát mảng hiệu mất ~4–10 ms, còn bản one-pass `O(1)` bộ nhớ chỉ mất ~0,23–0,26 ms.
- Các biến thể hay hỏi nối tiếp trong phỏng vấn: trả về **cặp ngày mua/bán**, mua bán **không giới hạn số lần** (LC 122), có **phí giao dịch** (LC 714), có **cooldown 1 ngày** (LC 309) và tối đa **`k` giao dịch** (LC 188).
:::

Ở bài [Two Sum](/blog/two-sum/) trước đó, ta hạ độ phức tạp từ `O(n²)` xuống `O(n)` bằng cách đổi `O(n)` bộ nhớ cho một cái `Map`. Sang **Best Time to Buy and Sell Stock (LeetCode 121)**, câu chuyện rẽ sang một hướng thú vị khác: bạn vẫn giảm từ `O(n²)` xuống `O(n)`, nhưng bộ nhớ phụ giữ nguyên ở mức **`O(1)`**. Không cần hash map, không cần sắp xếp, chỉ đúng hai biến số.

Đây là bài phỏng vấn khởi động rất hay gặp, và cũng là cánh cửa mở ra nguyên một họ bài về **greedy** và **state-machine dynamic programming** (LC 122, 714, 309, 123, 188). Mọi đoạn code TypeScript và số đo thời gian bên dưới đều đã chạy thử trên Node 22. Muốn xem tóm tắt nhanh thì bật **TL;DR**, muốn đọc sâu về state-machine DP cho **cooldown** và **tối đa `k` giao dịch** thì chuyển sang **Mở rộng**.

## Đọc kỹ đề và chọn đúng bài toán

Đề bài: cho mảng `prices`, trong đó `prices[i]` là giá cổ phiếu ở ngày thứ `i`. Bạn được phép mua vào một ngày và bán ra ở một ngày **sau ngày mua** (`buy < sell`). Hãy trả về lợi nhuận lớn nhất có thể đạt được. Nếu không thể sinh lời, trả về `0`.

Trước khi code trong phỏng vấn, mình thường chốt nhanh 4 ý với người hỏi:

- **Chỉ được giao dịch 1 lần, hay nhiều lần?** Giới hạn 1 lần là LC 121; nhiều lần sẽ chuyển sang greedy hoặc DP.
- **Có phí giao dịch hay thời gian chờ (cooldown) không?** Phí giao dịch làm chiến lược greedy đơn giản bị sai.
- **Trả về con số lợi nhuận, hay trả về luôn cặp ngày `(buyDay, sellDay)`?** Nếu cần trả ngày, cách cập nhật biến `buyDay` có một cái bẫy nhỏ dễ vấp.
- **Giá có thể bằng `0`, mảng có thể rỗng hoặc chỉ có 1 ngày không?** Với 0 hoặc 1 ngày thì chắc chắn không bán được, lợi nhuận là `0`.

Tùy theo bộ ràng buộc mà họ bài Stock chia thành 5 hướng khá rõ:

```mermaid
flowchart TD
    A["Họ bài Stock (prices[])"] --> B{"Được mua bán bao nhiêu lần?"}
    B -- "Tối đa 1 lần (LC 121)" --> C["Prefix min: O(n) time, O(1) space"]
    B -- "Không giới hạn (LC 122)" --> D{"Có phí hay cooldown?"}
    D -- "Không" --> E["Greedy cộng mọi đoạn tăng: O(n), O(1)"]
    D -- "Có phí giao dịch (LC 714)" --> F["2-state DP (cash, hold): O(n), O(1)"]
    D -- "Có cooldown 1 ngày (LC 309)" --> G["3-state DP (hold, sold, rest): O(n), O(1)"]
    B -- "Tối đa k lần (LC 123 / 188)" --> H["DP theo số giao dịch: O(n * k), O(k)"]
```

## Cách 1: Brute force để làm mốc đúng

Cách trực diện nhất là thử mọi cặp ngày `(buy, sell)` thỏa `buy < sell`, rồi giữ lại hiệu `prices[sell] - prices[buy]` lớn nhất:

```ts
function maxProfitBruteForce(prices: number[]): number {
  let best = 0;
  for (let buy = 0; buy < prices.length; buy++) {
    for (let sell = buy + 1; sell < prices.length; sell++) {
      const profit = prices[sell] - prices[buy];
      if (profit > best) best = profit;
    }
  }
  return best;
}

maxProfitBruteForce([7, 1, 5, 3, 6, 4]); // 5 (mua 1, bán 6)
maxProfitBruteForce([7, 6, 4, 3, 1]);    // 0 (không giao dịch)
```

Số cặp cần thử là `n * (n - 1) / 2`, tức time complexity là `O(n²)` (xem thêm cách đọc độ phức tạp vòng lặp trong [Big O từ gốc](/blog/big-o-notation/)) và bộ nhớ phụ là `O(1)`. Mình giữ hàm này làm bản chuẩn để chạy fuzz test so sánh với các bản tối ưu.

## Cách 2: Một lượt duyệt với prefix minimum `O(n)` / `O(1)`

Thử đảo góc nhìn: giả sử bạn quyết định **bán vào ngày thứ `i`** (với giá `prices[i]`). Để lãi cao nhất khi bán ở đúng ngày đó, bạn phải mua ở ngày nào trước `i`?

Chắc chắn là ngày có **giá thấp nhất từ ngày `0` đến ngày `i - 1`**.

Bạn không cần nhớ toàn bộ lịch sử giá những ngày trước đó. Bạn chỉ cần giữ đúng một con số: giá thấp nhất từng gặp tính tới hiện tại (`minPrice`). Đi từ trái sang phải, tại mỗi ngày chỉ có hai việc: nếu giá hôm nay thấp hơn `minPrice` thì cập nhật `minPrice`, còn không thì thử bán hôm nay xem lãi `price - minPrice` có phá kỷ lục `best` hay không:

```ts
function maxProfit(prices: number[]): number {
  let minPrice = Infinity;
  let best = 0;
  for (const price of prices) {
    if (price < minPrice) minPrice = price;
    else if (price - minPrice > best) best = price - minPrice;
  }
  return best;
}

maxProfit([7, 1, 5, 3, 6, 4]); // 5
maxProfit([2, 4, 1]);          // 2 (mua 2, bán 4; giá 1 ở cuối không làm mất best = 2)
```

Chạy tay từng bước với `prices = [7, 1, 5, 3, 6, 4]`:

| Ngày (`i`) | `price` | `minPrice` trước bước | Hành động | `minPrice` sau bước | `best` sau bước |
| --- | --- | --- | --- | --- | --- |
| 0 | `7` | `Infinity` | `7 < Infinity` -> cập nhật `minPrice` | `7` | `0` |
| 1 | `1` | `7` | `1 < 7` -> cập nhật `minPrice` | `1` | `0` |
| 2 | `5` | `1` | thử bán: `5 - 1 = 4 > 0` | `1` | `4` |
| 3 | `3` | `1` | thử bán: `3 - 1 = 2 <= 4` | `1` | `4` |
| 4 | `6` | `1` | thử bán: `6 - 1 = 5 > 4` | `1` | `5` |
| 5 | `4` | `1` | thử bán: `4 - 1 = 3 <= 5` | `1` | `5` |

Một chi tiết đáng để ý ở nhánh `else if`: khi `price < minPrice`, lợi nhuận nếu bán ngay hôm đó chắc chắn âm (hoặc bằng `0` với chính `minPrice` mới), nên bỏ qua phép tính `price - minPrice` luôn là hoàn toàn chính xác.

Time complexity là `O(n)`, space complexity là `O(1)`. Khác với Two Sum, ta không tốn thêm byte nào cho `Map` hay mảng phụ.

### Nếu đề yêu cầu trả về cả ngày mua và ngày bán

Người phỏng vấn rất thích hỏi nối thêm câu này để kiểm tra xem bạn có hiểu rõ biến trạng thái không. Cái bẫy nằm ở input như `[2, 4, 1]`: ở ngày cuối, giá rơi xuống `1`, nên chỉ số đáy tạm thời (`minDay`) nhảy sang `2`. Nếu bạn ghi đè luôn `buyDay = minDay`, hàm sẽ trả sai thành mua ngày `2` bán ngày `1`.

Cách viết đúng là tách bạch **đáy tạm thời (`minDay`)** với **cặp ngày tốt nhất đã chốt (`buyDay`, `sellDay`)**. Chỉ cập nhật `buyDay` và `sellDay` khi lợi nhuận thật sự tăng:

```ts
function maxProfitWithDays(
  prices: number[],
): { profit: number; buyDay: number; sellDay: number } | null {
  if (prices.length < 2) return null;
  let minDay = 0;
  let bestProfit = 0;
  let buyDay = 0;
  let sellDay = 0;

  for (let day = 1; day < prices.length; day++) {
    if (prices[day] < prices[minDay]) {
      minDay = day;
    } else if (prices[day] - prices[minDay] > bestProfit) {
      bestProfit = prices[day] - prices[minDay];
      buyDay = minDay;
      sellDay = day;
    }
  }
  return bestProfit > 0 ? { profit: bestProfit, buyDay, sellDay } : null;
}

maxProfitWithDays([7, 1, 5, 3, 6, 4]); // { profit: 5, buyDay: 1, sellDay: 4 }
maxProfitWithDays([2, 4, 1]);          // { profit: 2, buyDay: 0, sellDay: 1 }
```

## Cách 3: Góc nhìn Kadane trên mảng chênh lệch ngày

Nếu thay vì nhìn giá tuyệt đối, bạn nhìn vào **lãi/lỗ mỗi ngày** `diff[i] = prices[i] - prices[i - 1]`, bài toán lập tức trở thành **Maximum Subarray (LeetCode 53)** dùng thuật toán Kadane:

```ts
function maxProfitKadane(prices: number[]): number {
  let current = 0;
  let best = 0;
  for (let i = 1; i < prices.length; i++) {
    const diff = prices[i] - prices[i - 1];
    current = Math.max(0, current + diff); // tổng âm thì bỏ đoạn cũ, bắt đầu lại từ 0
    if (current > best) best = current;
  }
  return best;
}

maxProfitKadane([7, 1, 5, 3, 6, 4]); // 5
```

Cả bản prefix minimum lẫn bản Kadane đều là `O(n)` thời gian và `O(1)` bộ nhớ. Mình thích trình bày bản prefix minimum trong phỏng vấn vì trực quan hơn với bài cổ phiếu, rồi nhắc thêm liên hệ Kadane khi nói chuyện sâu hơn về phân loại mẫu bài.

## So sánh các cách giải và số đo thực tế trên Node 22

| Cách giải | Thời gian | Bộ nhớ phụ | Trả được ngày mua/bán | Ghi chú |
| --- | --- | --- | --- | --- |
| Brute force | `O(n²)` | `O(1)` | Có | Chỉ dùng cho `n` rất nhỏ hoặc làm bản đối chiếu test |
| Kadane tạo mảng `diffs` | `O(n)` | `O(n)` | Có (cần giữ điểm bắt đầu đoạn) | Cấp phát thêm mảng không cần thiết |
| Kadane tính `diff` tại chỗ | `O(n)` | `O(1)` | Có | Đẳng cấu với bài Maximum Subarray (LC 53) |
| One-pass prefix minimum | `O(n)` | `O(1)` | Có | Gọn, dễ đọc và dễ giải thích nhất trong phỏng vấn |

Mình chạy thử trên Node 22 với `n = 50.000` ngày giá dao động, đặt cặp mua/bán tốt nhất ở cuối mảng:

| Cài đặt (`n = 50.000`) | Thời gian đo được |
| --- | --- |
| Brute force (`O(n²)`) | ~2.851 ms (~2,85 giây) |
| Kadane cấp phát mảng `diffs` (`O(n)` time, `O(n)` space) | ~4–10 ms |
| One-pass prefix minimum (`O(n)` time, `O(1)` space) | ~0,23–0,26 ms |
| Kadane tính `diff` tại chỗ (`O(n)` time, `O(1)` space) | ~0,17–0,19 ms |

Hai bản `O(1)` bộ nhớ chạy nhanh hơn brute force hơn **10.000 lần**. Ngay cả khi so giữa hai bản cùng là `O(n)`, việc không cấp phát mảng trung gian giúp nhanh hơn **20–40 lần** vì tránh được cả chi phí cấp phát bộ nhớ lẫn GC.

## Những edge case hay làm hỏng code

1. **Giá giảm liên tục (`[7, 6, 4, 3, 1]`):** không được khởi tạo `best = -Infinity` rồi trả về số âm. Đề cho phép không giao dịch, nên `best` phải bắt đầu từ `0`.
2. **Đáy mới xuất hiện sau đỉnh tốt nhất (`[2, 4, 1]`):** `minPrice` cập nhật về `1` ở ngày cuối là bình thường, nhưng `best` vẫn phải giữ nguyên `2` (và nếu trả ngày thì `buyDay` vẫn phải là `0`, `sellDay` là `1`).
3. **Mảng rỗng hoặc 1 phần tử (`[]`, `[5]`):** cần trả về `0` (hoặc `null` với bản trả ngày) mà không truy cập ngoài biên.
4. **Giá bằng `0` (`[0, 5]` hoặc `[5, 0, 0]`):** khởi tạo `minPrice = Infinity` (hoặc `prices[0]` khi mảng không rỗng) xử lý tốt giá `0`; tránh kiểm tra truthy kiểu `if (!minPrice)` vì `0` là falsy trong JavaScript.
5. **Tất cả các ngày cùng một giá (`[3, 3, 3]`):** lợi nhuận bằng `0`.

## Các biến thể hay hỏi tiếp trong phỏng vấn

### 1. Mua bán nhiều lần không giới hạn (LeetCode 122)

Nếu đề bỏ giới hạn "chỉ giao dịch 1 lần", cho phép mua đi bán lại bao nhiêu lần tùy thích (miễn mỗi lúc chỉ cầm tối đa 1 cổ phiếu), lời giải lại ngắn đến bất ngờ: cứ hôm sau giá cao hơn hôm trước thì cộng phần chênh lệch vào tổng lãi.

```ts
function maxProfitUnlimited(prices: number[]): number {
  let profit = 0;
  for (let i = 1; i < prices.length; i++) {
    if (prices[i] > prices[i - 1]) profit += prices[i] - prices[i - 1];
  }
  return profit;
}

maxProfitUnlimited([7, 1, 5, 3, 6, 4]); // 7: (5 - 1) + (6 - 3)
maxProfitUnlimited([1, 2, 3, 4, 5]);    // 4: gom hết đoạn tăng
```

### 2. Mua bán nhiều lần nhưng có phí giao dịch (LeetCode 714)

Thêm đúng một điều kiện: mỗi lần bán mất phí `fee`. Lúc này chiến lược greedy ở LC 122 hỏng ngay, vì lãi ngày nhỏ có thể nhỏ hơn tiền phí, thà giữ cổ phiếu qua vài ngày để bán một lần cho đỡ tốn phí.

Giải pháp là giữ hai trạng thái ở cuối mỗi ngày:
- `cash`: tiền mặt tối đa khi **không cầm** cổ phiếu.
- `hold`: tiền tối đa khi **đang cầm** 1 cổ phiếu (đã trừ giá mua).

```ts
function maxProfitWithFee(prices: number[], fee: number): number {
  if (prices.length === 0) return 0;
  let cash = 0;
  let hold = -prices[0];
  for (let i = 1; i < prices.length; i++) {
    const prevCash = cash;
    cash = Math.max(cash, hold + prices[i] - fee); // đứng ngoài tiếp, hoặc bán hôm nay
    hold = Math.max(hold, prevCash - prices[i]);   // giữ tiếp, hoặc mua hôm nay
  }
  return cash;
}

maxProfitWithFee([1, 3, 2, 8, 4, 9], 2); // 8: (8 - 1 - 2) + (9 - 4 - 2)
```

Lưu ý biến `prevCash`: trong cùng một ngày, chuyển trạng thái sang `hold` phải đọc từ giá trị `cash` của ngày hôm trước, tránh bị dính trạng thái mới cập nhật ở dòng trên. Độ phức tạp vẫn là `O(n)` thời gian và `O(1)` bộ nhớ.

## Vài fun fact giúp hiểu sâu và nhớ lâu bài 121

### 1. Mũi tên thời gian: lý do `max(prices) - min(prices)` sai ngay ví dụ đầu

Nếu quên thứ tự ngày, nhiều người nghĩ bài này chỉ là `Math.max(...prices) - Math.min(...prices)`. Với `[7, 1, 5, 3, 6, 4]`, công thức đó ra `7 - 1 = 6`, tức là mua ở ngày 1 rồi quay ngược thời gian về ngày 0 để bán.

Điểm đẹp của biến `minPrice` là nó tự mã hóa "mũi tên thời gian" vào vòng lặp: tại ngày `i`, `minPrice` chỉ mới nhìn thấy các ngày `0..i-1`. Bạn không bao giờ vô tình bán ở quá khứ.

### 2. LC 121 thực chất là Kadane's algorithm (LC 53) đổi vỏ

Hãy viết mảng giá `[7, 1, 5, 3, 6, 4]` cạnh mảng hiệu từng ngày `diff[i] = prices[i] - prices[i - 1]`:

```
Ngày:       0    1    2    3    4    5
Giá:        7    1    5    3    6    4
Chênh lệch:     -6   +4   -2   +3   -2
                     |<--------->|
                     (+4) + (-2) + (+3) = +5  ===  6 - 1
```

Đây là **tổng rút gọn (telescoping sum)**:

```
(prices[2] - prices[1]) + (prices[3] - prices[2]) + (prices[4] - prices[3])
= prices[4] - prices[1]
```

Các giá ở giữa tự triệt tiêu sạch. Vì vậy, chọn hai ngày `buy < sell` có `prices[sell] - prices[buy]` lớn nhất hoàn toàn tương đương tìm đoạn con liên tiếp trên mảng `diff` có tổng lớn nhất. Hiểu bản chất này thì gặp LC 53 hay LC 121 bạn đều giải chung một tư duy.

### 3. Tại sao LC 122 "bán rồi mua lại cùng ngày" vẫn hợp lệ?

Nhìn code `maxProfitUnlimited`, với chuỗi tăng liên tục `[1, 3, 5]`, vòng lặp cộng `(3 - 1) + (5 - 3) = 4`. Thoạt nhìn giống như ngày 1 bạn bán ở giá `3` rồi lại mua ngay ở giá `3`, nghe hơi kỳ ngoài đời thật.

Nhưng nhờ đúng phép tổng rút gọn ở trên, `(3 - 1) + (5 - 3)` bằng hệt `5 - 1`, tức là mua ở `1` và giữ thẳng tới `5`. Chẻ nhỏ đoạn tăng chỉ là mẹo kế toán để code thành 3 dòng. Tới khi bài toán thêm phí giao dịch (LC 714), mẹo chẻ nhỏ đó không còn miễn phí nữa, và đó chính là ranh giới giữa greedy và dynamic programming.

### 4. Cùng `O(n)` nhưng `O(1)` bộ nhớ có thể nhanh hơn hàng chục lần

Trong bài [Two Sum](/blog/two-sum/), ta thấy sự khác biệt giữa `Map` và `Object` cùng ở `O(n)`. Ở bài 121 này, kết quả đo trên Node 22 cho thấy thêm một bài học khác: bản Kadane tạo mảng `diffs` tốn ~4–10 ms ở `n = 50.000`, trong khi bản tính `diff` trực tiếp chỉ tốn ~0,2 ms. Cả hai đều có Big-O là `O(n)`, nhưng bỏ được một lần cấp phát mảng 50.000 phần tử là đủ tạo chênh lệch 20–40 lần trong thực tế.

:::advanced
### State-machine DP cho Cooldown 1 ngày (LeetCode 309)

Khi đề yêu cầu **sau khi bán phải nghỉ 1 ngày** mới được mua lại, ta chỉ cần thêm đúng một trạng thái so với LC 714 thành 3 trạng thái rõ ràng:

```mermaid
stateDiagram-v2
    [*] --> rest
    rest --> rest: nghỉ tiếp
    rest --> hold: mua (-price)
    hold --> hold: giữ tiếp
    hold --> sold: bán (+price)
    sold --> rest: bắt buộc cooldown
```

Nhìn sơ đồ trạng thái rồi dịch thẳng thành code, hầu như không thể nhầm công thức chuyển trạng thái:

```ts
function maxProfitWithCooldown(prices: number[]): number {
  if (prices.length === 0) return 0;
  let hold = -prices[0]; // đang cầm cổ phiếu
  let sold = -Infinity;  // vừa bán trong ngày hôm nay
  let rest = 0;          // không cầm cổ phiếu và được phép mua

  for (let i = 1; i < prices.length; i++) {
    const prevHold = hold;
    const prevSold = sold;
    const prevRest = rest;
    hold = Math.max(prevHold, prevRest - prices[i]);
    sold = prevHold + prices[i];
    rest = Math.max(prevRest, prevSold);
  }
  return Math.max(sold, rest);
}

maxProfitWithCooldown([1, 2, 3, 0, 2]); // 3 (mua 1, bán 2, nghỉ, mua 0, bán 2)
```

Thời gian `O(n)`, bộ nhớ `O(1)`. Khởi tạo `sold = -Infinity` vì ở ngày `0` bạn chưa thể vừa bán cổ phiếu xong.

### Tổng quát hóa lên tối đa `k` giao dịch (LeetCode 123 và 188)

Với bài giới hạn tối đa `k` lần mua–bán (LC 123 là trường hợp riêng `k = 2`, LC 188 là `k` bất kỳ), ta duy trì hai mảng độ dài `k + 1`:
- `buy[t]`: tiền tối đa sau khi đã mua lần thứ `t`.
- `sell[t]`: tiền tối đa sau khi đã bán xong lần thứ `t`.

Có một tối ưu rất hữu ích ở đầu hàm: mỗi giao dịch cần ít nhất 2 ngày (1 ngày mua, 1 ngày bán). Nếu `k >= Math.floor(n / 2)`, giới hạn `k` thực chất tương đương không giới hạn, nhảy thẳng sang `maxProfitUnlimited` trong `O(n)` thời gian và `O(1)` bộ nhớ để tránh mảng lớn khi `k` tới `10^9`.

```ts
function maxProfitAtMostK(prices: number[], k: number): number {
  const n = prices.length;
  if (n < 2 || k <= 0) return 0;
  if (k >= Math.floor(n / 2)) return maxProfitUnlimited(prices);

  const buy = Array.from({ length: k + 1 }, () => -Infinity);
  const sell = Array.from({ length: k + 1 }, () => 0);

  for (const price of prices) {
    for (let t = 1; t <= k; t++) {
      buy[t] = Math.max(buy[t], sell[t - 1] - price);
      sell[t] = Math.max(sell[t], buy[t] + price);
    }
  }
  return sell[k];
}

maxProfitAtMostK([3, 3, 5, 0, 0, 3, 1, 4], 2); // 6: (3 - 0) + (4 - 1)
maxProfitAtMostK([7, 1, 5, 3, 6, 4], 1);       // 5: chính là LC 121
```

Độ phức tạp là `O(n * k)` thời gian và `O(k)` bộ nhớ. Khi `k = 1`, hàm trên rút gọn y hệt LC 121 (`buy[1]` giữ `-minPrice` và `sell[1]` giữ `best`).
:::

## Cách trình bày bài 121 trong phỏng vấn

1. Hỏi lại nhanh xem chỉ giao dịch 1 lần hay nhiều lần, có phí hay cooldown không, và chỉ cần trả lợi nhuận hay cần cả chỉ số ngày mua/bán.
2. Nêu gọn brute force `O(n²)` / `O(1)` để chốt điều kiện `buy < sell`, rồi chỉ thẳng chỗ thừa: với mỗi ngày bán, bạn chỉ cần giá nhỏ nhất trước đó.
3. Viết bản one-pass `O(n)` / `O(1)` và chạy tay trên hai case: `[7, 1, 5, 3, 6, 4]` (ra `5`) và `[2, 4, 1]` hoặc `[7, 6, 4, 3, 1]` (kiểm tra bẫy đáy ở cuối và giá giảm liên tục).
4. Sẵn sàng mở sang LC 122 (greedy) hoặc mô hình trạng thái (`cash`/`hold`/`rest`) nếu người phỏng vấn hỏi tiếp.

Bạn có thể đọc thêm bài trước trong cùng mạch này là [Two Sum](/blog/two-sum/), hoặc xem lại nền tảng ở [Căn bản DSA](/blog/dsa-fundamentals/), [Big O từ gốc](/blog/big-o-notation/) và [Cấu trúc dữ liệu trong TypeScript](/blog/data-structures-in-typescript/).
