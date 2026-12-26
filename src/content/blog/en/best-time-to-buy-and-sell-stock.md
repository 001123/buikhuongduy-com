---
title: "Best Time to Buy and Sell Stock (LeetCode 121): From O(1)-Space One-Pass to Kadane and State-Machine DP"
seoTitle: "LeetCode 121: Best Time to Buy and Sell Stock in TypeScript"
description: "A complete TypeScript walkthrough of LeetCode 121 (Best Time to Buy and Sell Stock): O(n²) brute force, O(n)/O(1) prefix minimum, returning buy/sell days, the link to Kadane's algorithm (LC 53), Node 22 benchmarks, fun facts, and follow-ups (LC 122, 714, 309, 188)."
pubDate: 2026-12-26T13:30:00+07:00
category: dsa
tags: [dsa, algorithms, greedy, dynamic-programming, typescript]
---

:::tldr
- Core problem (LeetCode 121): given an array `prices` where `prices[i]` is the stock price on day `i`, pick **one buy day** and **one later sell day** (`buy < sell`) to maximize profit. Return `0` if no profit is possible.
- **Brute force**: check every pair `buy < sell` in `O(n²)` time and `O(1)` space. Useful as a test oracle.
- **One-pass prefix minimum**: scan once while tracking the lowest price seen so far (`minPrice`) and the best profit (`best`). Achieves **`O(n)` time and `O(1)` space**, with zero extra data structures.
- **Link to Kadane's algorithm (LC 53)**: convert prices to day-over-day differences `prices[i] - prices[i - 1]`, and the problem becomes Maximum Subarray.
- Measured on Node 22 at `n = 50,000`: brute force takes ~2.85 s, Kadane with an allocated diff array takes ~4–10 ms, and `O(1)`-space one-pass finishes in ~0.23–0.26 ms.
- Common interview follow-ups: return the **actual buy/sell days**, **unlimited transactions** (LC 122), **transaction fee** (LC 714), **1-day cooldown** (LC 309), and **at most `k` transactions** (LC 188).
:::

In [Two Sum](/en/blog/two-sum/), we dropped from `O(n²)` to `O(n)` by spending `O(n)` memory on a `Map`. **Best Time to Buy and Sell Stock (LeetCode 121)** teaches the opposite lesson: you still go from `O(n²)` down to `O(n)`, yet auxiliary memory stays at **`O(1)`**. No hash map, no sorting, just two numbers.

It is one of the most frequent interview warm-ups, and it opens straight into an entire family of **greedy** and **state-machine dynamic programming** problems (LC 122, 714, 309, 123, 188). Every TypeScript snippet and benchmark below was run on Node 22. Use **TL;DR** for a quick review, or switch to **Advanced** for state-machine DP with **cooldown** and **at most `k` transactions**.

## Clarify the constraints first

The problem: given an array `prices` where `prices[i]` is the price on day `i`, choose a single day to buy and a **later day** to sell (`buy < sell`). Return the maximum profit you can achieve, or `0` if no transaction makes money.

Before writing code in an interview, I clarify four quick details:

- **One transaction, or multiple?** One transaction is LC 121; multiple transactions move into greedy or DP.
- **Is there a transaction fee or cooldown?** A fee breaks the simple greedy approach.
- **Return only the profit, or also the `(buyDay, sellDay)` pair?** Returning days introduces a subtle tracking bug if you overwrite `buyDay` too early.
- **Can prices be `0`, or can `prices` be empty or length 1?** With fewer than 2 days, no sale is possible and the answer is `0`.

Those answers split the Stock family into five clean buckets:

```mermaid
flowchart TD
    A["Stock problems (prices[])"] --> B{"How many transactions?"}
    B -- "At most 1 (LC 121)" --> C["Prefix min: O(n) time, O(1) space"]
    B -- "Unlimited (LC 122)" --> D{"Any fee or cooldown?"}
    D -- "None" --> E["Greedy sum of upward moves: O(n), O(1)"]
    D -- "Transaction fee (LC 714)" --> F["2-state DP (cash, hold): O(n), O(1)"]
    D -- "1-day cooldown (LC 309)" --> G["3-state DP (hold, sold, rest): O(n), O(1)"]
    B -- "At most k (LC 123 / 188)" --> H["Transaction DP: O(n * k), O(k)"]
```

## Approach 1: Brute force as a baseline

The most direct version tests every pair `(buy, sell)` with `buy < sell` and keeps the highest `prices[sell] - prices[buy]`:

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

maxProfitBruteForce([7, 1, 5, 3, 6, 4]); // 5 (buy at 1, sell at 6)
maxProfitBruteForce([7, 6, 4, 3, 1]);    // 0 (no transaction)
```

That checks `n * (n - 1) / 2` pairs, giving `O(n²)` time (see [Big O from First Principles](/en/blog/big-o-notation/)) and `O(1)` space. I keep it around as an oracle to fuzz-test the faster versions.

## Approach 2: One-pass prefix minimum `O(n)` / `O(1)`

Flip the question around: suppose you decide to **sell on day `i`** at `prices[i]`. Which earlier day gives the highest profit?

Always the day with the **lowest price seen from day `0` through `i - 1`**.

You do not need the full price history. Tracking a single running minimum (`minPrice`) is enough. Walking left to right, each day does one of two things: update `minPrice` if today is cheaper, otherwise check whether selling today (`price - minPrice`) beats `best`:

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
maxProfit([2, 4, 1]);          // 2 (buy 2, sell 4; trailing 1 keeps best = 2)
```

Trace `prices = [7, 1, 5, 3, 6, 4]`:

| Day (`i`) | `price` | `minPrice` before | Action | `minPrice` after | `best` after |
| --- | --- | --- | --- | --- | --- |
| 0 | `7` | `Infinity` | `7 < Infinity` -> update `minPrice` | `7` | `0` |
| 1 | `1` | `7` | `1 < 7` -> update `minPrice` | `1` | `0` |
| 2 | `5` | `1` | try selling: `5 - 1 = 4 > 0` | `1` | `4` |
| 3 | `3` | `1` | try selling: `3 - 1 = 2 <= 4` | `1` | `4` |
| 4 | `6` | `1` | try selling: `6 - 1 = 5 > 4` | `1` | `5` |
| 5 | `4` | `1` | try selling: `4 - 1 = 3 <= 5` | `1` | `5` |

Notice the `else if`: whenever `price < minPrice`, selling on that day can only yield a negative (or zero) profit, so skipping the profit check is completely safe.

Time complexity is `O(n)` and space complexity is `O(1)`. Unlike Two Sum, we pay zero extra memory.

### Returning the actual buy and sell days

Interviewers often add this twist to check whether you separate candidate state from committed state. Look at `[2, 4, 1]`: on the last day the price drops to `1`, so the running minimum index (`minDay`) moves to `2`. If you blindly set `buyDay = minDay`, you end up reporting buy day `2` and sell day `1`, which is backwards.

Keep the **candidate minimum day (`minDay`)** separate from the **committed best pair (`buyDay`, `sellDay`)**, and only update `buyDay` and `sellDay` when `bestProfit` actually improves:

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

## Approach 3: Kadane's algorithm on daily differences

If you look at **day-over-day price changes** `diff[i] = prices[i] - prices[i - 1]` instead of raw prices, the problem turns directly into **Maximum Subarray (LeetCode 53)** using Kadane's algorithm:

```ts
function maxProfitKadane(prices: number[]): number {
  let current = 0;
  let best = 0;
  for (let i = 1; i < prices.length; i++) {
    const diff = prices[i] - prices[i - 1];
    current = Math.max(0, current + diff); // drop negative streak and restart from 0
    if (current > best) best = current;
  }
  return best;
}

maxProfitKadane([7, 1, 5, 3, 6, 4]); // 5
```

Both prefix minimum and on-the-fly Kadane run in `O(n)` time and `O(1)` space. I lead with prefix minimum in interviews because it reads naturally for a stock prompt, then mention Kadane as a bonus insight.

## Complexity comparison and Node 22 benchmarks

| Approach | Time | Auxiliary space | Can return buy/sell days | Notes |
| --- | --- | --- | --- | --- |
| Brute force | `O(n²)` | `O(1)` | Yes | Tiny `n` or test oracle only |
| Kadane with explicit `diffs` array | `O(n)` | `O(n)` | Yes (track subarray start) | Unnecessary array allocation |
| Kadane computing `diff` on the fly | `O(n)` | `O(1)` | Yes | Identical structure to Maximum Subarray (LC 53) |
| One-pass prefix minimum | `O(n)` | `O(1)` | Yes | Cleanest to read and explain in an interview |

I benchmarked all four on Node 22 with `n = 50,000` oscillating daily prices and the best buy/sell pair near the end:

| Implementation (`n = 50,000`) | Measured time |
| --- | --- |
| Brute force (`O(n²)`) | ~2,851 ms (~2.85 s) |
| Kadane allocating `diffs` array (`O(n)` time, `O(n)` space) | ~4–10 ms |
| One-pass prefix minimum (`O(n)` time, `O(1)` space) | ~0.23–0.26 ms |
| Kadane computing `diff` on the fly (`O(n)` time, `O(1)` space) | ~0.17–0.19 ms |

The `O(1)`-space versions run over **10,000× faster** than brute force. Even among `O(n)` solutions, skipping the intermediate `diffs` array makes the loop **20–40× faster** by avoiding allocation and GC overhead.

## Edge cases that break quick implementations

1. **Strictly decreasing prices (`[7, 6, 4, 3, 1]`):** initialize `best = 0`, never `-Infinity`. Skipping the trade altogether is allowed, so negative profit is wrong.
2. **A lower price arrives after the best sell (`[2, 4, 1]`):** `minPrice` updating to `1` on the last day is fine, as long as `best` stays `2` (and `buyDay`/`sellDay` remain `0` and `1`).
3. **Empty or single-day array (`[]`, `[5]`):** return `0` (or `null` when returning days) without reading out of bounds.
4. **Zero prices (`[0, 5]` or `[5, 0, 0]`):** initializing `minPrice = Infinity` handles `0` cleanly; avoid truthy checks like `if (!minPrice)` because `0` is falsy in JavaScript.
5. **Flat prices (`[3, 3, 3]`):** profit is `0`.

## Interview follow-ups built on LC 121

### 1. Unlimited transactions (LeetCode 122)

Drop the one-transaction cap and allow buying and selling as often as you want (holding at most one share at a time). The optimal code shrinks to a greedy one-liner: collect every positive day-over-day increase.

```ts
function maxProfitUnlimited(prices: number[]): number {
  let profit = 0;
  for (let i = 1; i < prices.length; i++) {
    if (prices[i] > prices[i - 1]) profit += prices[i] - prices[i - 1];
  }
  return profit;
}

maxProfitUnlimited([7, 1, 5, 3, 6, 4]); // 7: (5 - 1) + (6 - 3)
maxProfitUnlimited([1, 2, 3, 4, 5]);    // 4: captures the whole climb
```

### 2. Unlimited transactions with a fee (LeetCode 714)

Add one rule: every sale pays a fixed `fee`. Greedy breaks immediately because small upward hops may earn less than the fee; holding through a shallow dip to pay the fee once can beat trading twice.

Track two states at the end of each day:
- `cash`: maximum money while **not holding** a share.
- `hold`: maximum money while **holding** a share (after paying its buy price).

```ts
function maxProfitWithFee(prices: number[], fee: number): number {
  if (prices.length === 0) return 0;
  let cash = 0;
  let hold = -prices[0];
  for (let i = 1; i < prices.length; i++) {
    const prevCash = cash;
    cash = Math.max(cash, hold + prices[i] - fee); // stay in cash, or sell today
    hold = Math.max(hold, prevCash - prices[i]);   // keep holding, or buy today
  }
  return cash;
}

maxProfitWithFee([1, 3, 2, 8, 4, 9], 2); // 8: (8 - 1 - 2) + (9 - 4 - 2)
```

Keep `prevCash` in a temporary variable so buying today reads yesterday's `cash` rather than the value just overwritten on the line above. Complexity stays `O(n)` time and `O(1)` space.

## A few fun facts that make LC 121 stick

### 1. The arrow of time: why `max(prices) - min(prices)` fails on example one

If you forget day order, it is tempting to write `Math.max(...prices) - Math.min(...prices)`. On `[7, 1, 5, 3, 6, 4]` that gives `7 - 1 = 6`, which means buying on day 1 and traveling back in time to sell on day 0.

Tracking `minPrice` as you scan left to right bakes the arrow of time straight into the loop: on day `i`, `minPrice` has only ever seen days `0..i-1`, so selling in the past is impossible by construction.

### 2. LC 121 is Kadane's algorithm (LC 53) in disguise

Line up `[7, 1, 5, 3, 6, 4]` above its daily differences `diff[i] = prices[i] - prices[i - 1]`:

```
Day:         0    1    2    3    4    5
Price:       7    1    5    3    6    4
Daily diff:      -6   +4   -2   +3   -2
                      |<--------->|
                      (+4) + (-2) + (+3) = +5  ===  6 - 1
```

This is a **telescoping sum**:

```
(prices[2] - prices[1]) + (prices[3] - prices[2]) + (prices[4] - prices[3])
= prices[4] - prices[1]
```

Every intermediate price cancels out. Picking two days `buy < sell` that maximize `prices[sell] - prices[buy]` is mathematically identical to finding the maximum-sum contiguous subarray of `diff`. Once you see that, LC 53 and LC 121 share the same mental model.

### 3. Why "sell and re-buy on the same day" works in LC 122

On a rising streak `[1, 3, 5]`, `maxProfitUnlimited` adds `(3 - 1) + (5 - 3) = 4`. That looks as if you sold at `3` and immediately bought back at `3`, which sounds strange in real trading.

By the exact same telescoping sum, `(3 - 1) + (5 - 3)` equals `5 - 1`, which is identical to buying at `1` and holding straight through to `5`. Splitting the climb is just an accounting trick that keeps the code to three lines. The moment a transaction fee appears (LC 714), splitting stops being free, and that is the exact boundary where greedy gives way to dynamic programming.

### 4. Same `O(n)`, yet `O(1)` space can run dozens of times faster

In [Two Sum](/en/blog/two-sum/), we saw `Map` beat `Object` by nearly 3× at the same `O(n)`. Here, the Node 22 benchmark shows a second practical angle: allocating a 50,000-element `diffs` array takes ~4–10 ms, while computing `diff` on the fly takes ~0.2 ms. Both are `O(n)`, yet skipping one intermediate allocation produces a 20–40× speedup in real execution time.

:::advanced
### State-machine DP for a 1-day cooldown (LeetCode 309)

When selling forces a **1-day cooldown** before you can buy again, expand the two states from LC 714 into three:

```mermaid
stateDiagram-v2
    [*] --> rest
    rest --> rest: stay idle
    rest --> hold: buy (-price)
    hold --> hold: keep holding
    hold --> sold: sell (+price)
    sold --> rest: mandatory cooldown
```

Once the state diagram is on the board, each line of code maps one-to-one from the incoming arrows:

```ts
function maxProfitWithCooldown(prices: number[]): number {
  if (prices.length === 0) return 0;
  let hold = -prices[0]; // holding a share
  let sold = -Infinity;  // just sold today
  let rest = 0;          // no share, free to buy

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

maxProfitWithCooldown([1, 2, 3, 0, 2]); // 3 (buy 1, sell 2, cool, buy 0, sell 2)
```

Time is `O(n)` and space is `O(1)`. We initialize `sold = -Infinity` because you cannot have already sold a share on day `0`.

### Generalizing to at most `k` transactions (LeetCode 123 and 188)

For at most `k` buy-sell pairs (LC 123 fixes `k = 2`; LC 188 takes arbitrary `k`), maintain two arrays of length `k + 1`:
- `buy[t]`: maximum balance after completing the `t`-th buy.
- `sell[t]`: maximum balance after completing the `t`-th sell.

One important guard at the top: each completed trade needs at least 2 days (one to buy, one to sell). When `k >= Math.floor(n / 2)`, the cap cannot bind, so fall back to `maxProfitUnlimited` in `O(n)` time and `O(1)` space instead of allocating huge arrays when `k` is up to `10^9`.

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
maxProfitAtMostK([7, 1, 5, 3, 6, 4], 1);       // 5: reduces to LC 121
```

Time complexity is `O(n * k)` and space is `O(k)`. Setting `k = 1` reduces the recurrence straight back to LC 121 (`buy[1]` tracks `-minPrice` and `sell[1]` tracks `best`).
:::

## Presenting LC 121 in an interview

1. Clarify the trade cap (1 vs unlimited), whether fees or cooldowns exist, and whether you need only the profit or the buy/sell days too.
2. Mention the `O(n²)` / `O(1)` brute force briefly to confirm the `buy < sell` rule, then point out that any sell day only depends on the minimum price before it.
3. Code the `O(n)` / `O(1)` one-pass solution and dry-run two cases: `[7, 1, 5, 3, 6, 4]` (`5`) and `[2, 4, 1]` or `[7, 6, 4, 3, 1]` (checking trailing lows and decreasing prices).
4. Be ready to pivot to LC 122 (greedy) or the state-machine view (`cash`/`hold`/`rest`) if the interviewer layers on extra rules.

You can read the previous post in this series, [Two Sum](/en/blog/two-sum/), or review the core building blocks in [DSA Fundamentals](/en/blog/dsa-fundamentals/), [Big O from First Principles](/en/blog/big-o-notation/), and [Data Structures in TypeScript](/en/blog/data-structures-in-typescript/).
