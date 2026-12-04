---
title: "HackerRank Problem Solving Certification: 4 Techniques for Basic and Intermediate"
seoTitle: "HackerRank Problem Solving Certification: 4 Techniques"
description: "Notes after earning both HackerRank Problem Solving certificates (Basic, Intermediate): four algorithm techniques that come up, one self-written practice problem per technique with a TypeScript solution, how to pick a complexity from the constraints, and a checklist before submitting."
pubDate: 2026-12-04T16:00:00+07:00
tags: [dsa, algorithms, hackerrank, certification, interview]
---

:::tldr
- HackerRank has two Problem Solving certificates: **Basic** and **Intermediate**. Each test I took had two questions, graded by hidden test cases, including very large ones that catch slow solutions.
- **Basic:** sort then go greedy, and a fixed-size sliding window.
- **Intermediate:** bit manipulation combined with frequency counting, and a prefix-counting data structure (Fenwick Tree).
- Read the limit on `n` before you code. With `n` in the hundreds of thousands, `O(n²)` will almost certainly time out.
- Before submitting: a number type that is big enough (overflow is the most common bug), edge cases, and the exact output format.
:::

After [the three SQL certificates](/en/blog/hackerrank-sql-certification/), I moved on to HackerRank's Problem Solving track. Same reason as before: I am aiming for both Fullstack and Frontend roles, and many interview loops still include an algorithm round. A certificate with a verification link is a tidier signal than "I practise on LeetCode".

I passed both levels:

- [Problem Solving (Basic)](https://www.hackerrank.com/certificates/9bb5fe2b48eb)
- [Problem Solving (Intermediate)](https://www.hackerrank.com/certificates/55ccd6df0a48)

This post **does not reproduce the test questions**. They belong to HackerRank, and publishing them only devalues the certificate for whoever takes it next. Instead, I pulled out the four techniques the tests check and wrote my own practice problem for each. I submitted in C, but the code here is TypeScript for readability. Every example has been run.

Pick **TL;DR** above for a quick review. **Advanced** adds proofs and a few harder variants.

## What the test looks like

You work in the browser, against a timer, in the language of your choice. Each question gives a description, input constraints, a function to complete and a few sample cases. **Run** executes the samples; **Submit** grades against the hidden tests.

Unlike SQL, the hidden tests here check **speed** as well as correctness. A brute-force solution often passes every sample and then fails the last few tests on time. So the most important habit I took away: read the constraints first, pick a complexity, and only then think about the algorithm.

| Max `n` | Acceptable complexity (rough guide) |
| --- | --- |
| ~ 20 | `O(2ⁿ)`, `O(n!)` for very small `n` |
| ~ 5,000 | `O(n²)` |
| ~ 100,000 – 1,000,000 | `O(n log n)` or `O(n)` |
| Small element values (a few thousand) | You can loop over **values** instead of elements |

That last row is the hint I see skipped most often. When a problem bounds the values to a small range, it is usually nudging you toward counting frequencies.

## Basic, technique 1: sort, then go greedy

The shape: choose an order or a pairing that minimises a total cost. Trying every permutation is `O(n!)`, so the real question is: **sorted by what does a greedy pass become correct?**

Practice problem: a service counter serves `n` customers one after another, and customer `i` needs `t[i]` minutes. A customer's waiting time is the total service time of everyone ahead of them. Choose an order that minimises the **total waiting time**, and return that total.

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

| Service order | Each customer's wait | Total |
| --- | --- | --- |
| 5, 1, 3 (as given) | 0, 5, 6 | 11 |
| 1, 3, 5 (ascending) | 0, 1, 4 | 5 |

Serve the short jobs first, because each customer's service time is added to the wait of everyone behind them.

Two easy mistakes in JavaScript:

- `arr.sort()` without a comparator sorts as strings: `[10, 9, 1].sort()` gives `[1, 10, 9]`. Always pass `(a, b) => a - b`.
- `sort` mutates in place. If the caller still needs the original array, copy it first, as above.

The hard part of this pattern is not the code; it is trusting that greedy is correct. My trick: swap two adjacent elements of the result and check whether the total goes up. If swapping any out-of-order pair never helps, sorting is enough. The **Advanced** section makes that argument rigorous.

## Basic, technique 2: fixed-size sliding window

The shape: find the best contiguous run of exactly `k` elements (in an array or a string) by some measure: the largest sum, the most characters matching a rule, and so on. Recomputing each run from scratch is `O(n·k)`. A sliding window only updates what changed, so it is `O(n)`.

Practice problem: `steps` holds the number of steps walked each day. Find the run of `k` consecutive days with the largest total. If several runs tie, take the earliest. Return the start index and the total.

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

| Window (indices) | Values | Sum |
| --- | --- | --- |
| 0–2 | 3, 8, 2 | 13 |
| 1–3 | 8, 2, 9 | 19 |
| 2–4 | 2, 9, 4 | 15 |
| 3–5 | 9, 4, 7 | **20** |
| 4–6 | 4, 7, 1 | 12 |

A small detail that costs points: `sum > best` (not `>=`) is what keeps the **earliest** run on a tie. Problems usually specify the tie-break, and the hidden tests check exactly that.

For strings the structure is the same. Replace the sum with a counter: add when a character enters the window, subtract when one leaves. Don't forget the edge cases: `k` equal to the length, or what to return when no run satisfies the rule.

## Intermediate, technique 3: bit tricks and frequency counting

The shape: count pairs `(i, j)` with `i < j` that satisfy some condition on their bits. Checking every pair is `O(n²)`, too slow for large `n`. But when the values sit in a small range, you can **group elements by value** (or by some property of the value) and count per group.

The bit trick most worth memorising: `x & (x - 1)` clears the lowest set bit of `x`, so `12 (1100)` becomes `8 (1000)`. A lot follows from it, such as counting set bits in the problem below.

Practice problem: given an array of non-negative integers, count the pairs `i < j` where `arr[i]` and `arr[j]` have the **same number of set bits** in binary.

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

| Value | Binary | Set bits |
| --- | --- | --- |
| 3 | 011 | 2 |
| 5 | 101 | 2 |
| 6 | 110 | 2 |
| 8 | 1000 | 1 |
| 1 | 001 | 1 |
| 7 | 111 | 3 |

The two-bit group has 3 elements, giving `3·2/2 = 3` pairs. The one-bit group has 2, giving 1 pair. Total 4. From `O(n²)` down to `O(n)`.

The general idea: when you can't visit every pair of elements, find a "group" such that the condition depends only on the group, then count per group. The group can be the value itself, a remainder, or the number of set bits as here. Few groups means cheap counting, however large `n` gets.

The bug I nearly shipped here: **overflow**. The number of pairs can reach about `n²/2`. With `n` in the hundreds of thousands, that is far beyond a 32-bit `int`. In C you need `long long`, and multiply by `1LL` before multiplying two `int`s. JavaScript numbers are 64-bit floats and safe up to `2⁵³`, but the bitwise operators (`&`, `|`, `>>`) coerce to signed 32-bit. Don't use bit operations on large numbers.

## Intermediate, technique 4: Fenwick Tree (Binary Indexed Tree)

The shape: walk the array left to right, and at each element ask "among the elements seen so far, how many are less than or equal to `x`?". Answering by rescanning is `O(n²)`. A Fenwick Tree answers prefix queries and takes updates, both in `O(log n)`.

The core idea: a 1-indexed array `tree` where cell `i` stores the sum of a range ending at `i`, whose length is the lowest set bit of `i` (`i & -i`).

- **Update** at `i`: add to cell `i`, then climb with `i += i & -i`.
- **Prefix query** `1..i`: add cell `i`, then descend with `i -= i & -i`.

The classic practice problem: count **inversions**, the pairs `i < j` with `arr[i] > arr[j]`. Values are integers from 1 to `maxValue`.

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

| Step | `x` | Seen | ≤ `x` among them | Greater than `x` |
| --- | --- | --- | --- | --- |
| 0 | 3 | 0 | 0 | 0 |
| 1 | 1 | 1 | 0 | 1 |
| 2 | 4 | 2 | 2 | 0 |
| 3 | 1 | 3 | 1 | 2 |
| 4 | 5 | 4 | 4 | 0 |
| 5 | 2 | 5 | 2 | 3 |

Total 6. Three things I always check when using a Fenwick Tree:

1. **Indices start at 1.** If values can be 0, shift everything up by 1. Calling `add(0)` loops forever because `0 & -0` is 0.
2. **Compress large values.** If values go up to `10⁹`, sort the distinct values and replace each with its rank.
3. **"Less than" or "less than or equal".** `countUpTo(x)` includes values equal to `x`. For strictly less, call `countUpTo(x - 1)`.

:::advanced
### Why sorting is enough: the exchange argument

For the service counter, suppose an optimal order has two adjacent customers A then B with `t[A] > t[B]`. Swap them:

- Everyone before and after the pair waits the same, because the pair's combined time is unchanged.
- Before the swap, B waits an extra `t[A]`. After it, A waits an extra `t[B]`. Since `t[B] < t[A]`, the total drops.

So an optimal order can't contain an adjacent pair out of order, and an order with no adjacent pair out of order is ascending. This is the **exchange argument**, the standard proof for most greedy problems: assume an optimal solution deviates from the greedy order somewhere, then show that fixing the deviation never makes things worse.

### Variable-size sliding window

Fixed windows are the first step. A harder variant: find the **shortest** run whose sum is at least `S` (with non-negative numbers). Use two pointers: grow the right edge until the sum is enough, then shrink the left edge until it no longer is.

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

Each element enters and leaves the window once, so it is still `O(n)` despite the nested `while`. It only works for non-negative numbers: with negatives, shrinking from the left doesn't necessarily lower the sum.

### Fenwick Tree or Segment Tree

A Fenwick Tree is far shorter (a few lines), but it only suits operations with an inverse, like addition: the sum of `[l, r]` is `prefix(r) − prefix(l − 1)`. For range min/max, or updating a whole range at once, a Segment Tree (with lazy propagation) is more flexible. Under exam time pressure, I reach for Fenwick whenever the problem only needs prefix counts or sums.

### Writing it in C: what JavaScript does for you

I chose C because I knew it from university and it runs fast. In exchange, a few things are on you:

- Input parsing: the HackerRank template already reads the input. Leave that part alone.
- `qsort` needs a comparator. `return a - b;` can overflow on large values; `return (a > b) - (a < b);` is safer.
- Large arrays declared inside a function can overflow the stack. Use `malloc`/`calloc`, or declare them globally.
- Use `long long` for counters and sums from the start.
:::

## My checklist before hitting Submit

1. Read the limits on `n` and on the values. Does my complexity fit?
2. Number types: can a sum, a pair count or a product exceed 32 bits?
3. Edge cases: a single element, all elements equal, the value 0, `k` equal to `n`.
4. Tie-breaks: when several answers tie, which one does the problem want (earliest, smallest)?
5. May the function mutate its input? Does sorting in place affect anything?
6. Run the samples, then add a small case you can work out by hand. If time allows, write a brute-force version and compare on a few small random arrays.
7. Return the right type in the right format. No leftover `console.log`/`printf` debugging.

## More practice

| Variant | Technique |
| --- | --- |
| Schedule `n` jobs with deadlines to minimise the maximum lateness | Sort by deadline, ascending |
| The length-`k` run with the most even numbers | Sliding window with a counter |
| Count pairs whose sum is divisible by 60 | Frequencies of `x % 60` |
| Count pairs of numbers with the same leading digit | Frequencies of the leading digit |
| For each element, count the smaller elements to its right | Fenwick, scanning right to left |

## Were the two certificates worth it?

For me, yes. Most day-to-day frontend work doesn't need a Fenwick Tree, and I won't pretend it does. But preparing for the tests forced me back into the habits of reading constraints, estimating complexity and thinking about edge cases before writing code. That is also what an interviewer wants to see when they hand you an algorithm problem.

It doesn't replace experience designing systems or shipping real products. But together with [the three SQL certificates](/en/blog/hackerrank-sql-certification/), I now have five verification links on my CV, each with a write-up behind it.
