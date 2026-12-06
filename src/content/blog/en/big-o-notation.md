---
title: "Big O From the Ground Up: Working Out Complexity Yourself and Explaining It in Interviews"
seoTitle: "Big O Explained: How to Calculate Time and Space Complexity"
description: "Big O for developers: who picks the variables, the simplification rules, reading complexity from loops, an intuition for log n, best/average/worst case, space complexity, amortized cost and hidden costs in JavaScript, with measured TypeScript examples."
pubDate: 2026-12-06T12:00:00+07:00
category: dsa
tags: [dsa, algorithms, big-o, complexity, typescript]
---

:::tldr
- **Big O** describes **how fast** the step count (or memory) grows as the input gets bigger. It does not measure seconds.
- You choose the variables. `n` is usually the array length, but two independent inputs need two variables, such as `O(n + m)`.
- Two simplification rules: drop constants (`O(5n)` = `O(n)`) and keep the biggest term (`O(n² + n)` = `O(n²)`). Never merge two different variables.
- Reading code: sequential blocks **add**, nested loops **multiply**. An inner loop running from `i` to `n` is still `O(n²)`.
- `O(log n)` shows up when each step throws away a **fraction** of the input (halving). A billion items takes about 30 steps.
- If you can only give one number, give the **worst case**. Mention the average case when it is very different (quick sort, hash tables).
- Space complexity counts extra memory, **including the call stack** of recursion. It skips the input and usually the output.
- In JavaScript, `includes`, `indexOf`, `slice`, spread `[...]` and `shift()` are all `O(n)`. Put one inside a loop and you have `O(n²)`.
:::

My [DSA fundamentals](/en/blog/dsa-fundamentals/) post has a Big-O table for quick lookup. That table tells you `O(n log n)` beats `O(n²)`. It does not teach you to work out the complexity of your own code, or to explain it cleanly when an interviewer asks "what's the complexity of this, and why?".

This post covers exactly that part. Every snippet is TypeScript, run on Node 22, and the timings are ones I measured. Pick **TL;DR** for a quick review, or **Advanced** for the formal definitions and the hidden costs.

## Before Big O: what makes an algorithm correct

An algorithm is a sequence of steps that takes an input and returns an output. In exercises and interviews, two more conditions are implied:

1. **Deterministic**: the same input always gives the same output.
2. **Correct for every valid input**, not only the examples in the prompt.

The second one is easier to forget. Say you want the cheapest price in a product list:

```ts
function findCheapestBuggy(prices: number[]): number {
  let min = 0; // bug: 0 is already below every positive price
  for (const p of prices) if (p < min) min = p;
  return min;
}

findCheapestBuggy([120, 45, 80]); // 0, wrong
```

No price is below `0`, so the function always returns `0`. Start from the data itself instead:

```ts
function findCheapest(prices: number[]): number {
  let min = prices[0]; // use the first item as the baseline
  for (const p of prices) if (p < min) min = p;
  return min;
}

findCheapest([120, 45, 80]); // 45
```

This version assumes a non-empty array. That assumption is part of "valid input", and in an interview I say it out loud before writing code. Correct first, then fast.

## You choose the variables

Big O is a math function, and whoever analyzes the code picks its variables. The only rule: a variable must be something that **changes between inputs** and **affects the step count**.

For `findCheapest`, what changes is the number of prices. Call it `n`. The loop runs `n` times, so time is `O(n)`. The letter `n` is just convention. Calling it `k` or `priceCount` is not wrong, it just makes readers pause.

Two independent inputs get two variables. Here is finding the tags two posts share:

```ts
function sharedTagsSlow(a: string[], b: string[]): string[] {
  return a.filter((tag) => b.includes(tag)); // includes scans all of b
}

function sharedTags(a: string[], b: string[]): string[] {
  const inB = new Set(b); // O(m) to build the Set
  return a.filter((tag) => inB.has(tag)); // n lookups, O(1) each
}
```

With `n = a.length` and `m = b.length`, the slow version is `O(n·m)` and the `Set` version is `O(n + m)`. Writing `O(n²)` for the slow one is wrong, since the arrays can be wildly different in size: `a` has 3 items, `b` has a million.

Common variable choices:

| Input | Usual variables |
| --- | --- |
| One array or string | `n` for the length |
| Matrix or grid | `r` rows, `c` columns (or `m × n`) |
| Graph | `V` vertices, `E` edges |
| List of strings | `n` strings, `L` for the longest length |
| A single number `n` | The value of `n` itself (a loop up to `n`) |

There is one more hidden assumption: adding, multiplying or comparing integers counts as `O(1)`, even though bigger numbers cost more. For JavaScript `number` (at most 64 bits) that holds. For `BigInt` it does not. The Advanced section has numbers.

## The two simplification rules

### Drop constants

`O(3n)`, `O(n / 2)` and `O(1000n)` are all written `O(n)`.

The reason: Big O asks "what happens when `n` doubles?". Algorithm A takes `n` steps and B takes `5n`. Double `n` and both take twice as long. Multiply it by ten and both take ten times as long. B is five times slower at every size, but the **shape of growth** is identical. Big O only cares about that shape.

### Keep the biggest term

`O(n² + 100n + 5000)` is written `O(n²)`. At `n = 10`, the `5000` dominates. At `n = 1,000,000`, `n²` is a trillion while `100n + 5000` is about a hundred million, under 0.01%. Big O looks at `n` heading to infinity, so the small terms go.

The ordering to know which term wins: `1 < log n < n < n log n < n² < n³ < 2ⁿ < n!`.

This rule applies to **the same variable** only. `O(n + m)` keeps both, since you do not know which is bigger. Only when the problem guarantees `m ≤ n` can you reduce it to `O(n)`.

### `O(1)` does not mean fast

`O(1)` means the step count does not depend on input size. A function that always runs exactly 5 million steps is still `O(1)`. It is predictable, and it may be slower than an `O(n)` function for every `n` you will ever see.

## Reading complexity from code

Most everyday code needs two operations: **sequential means add, nested means multiply**.

```ts
function report(orders: number[], refunds: number[]): void {
  let total = 0;
  for (const o of orders) total += o; // O(n)
  for (const o of orders) if (o > 1000) console.log("big order", o); // O(n)
  for (const r of refunds) total -= r; // O(m)
  console.log(total); // O(1)
}
```

The total is `O(n + n + m + 1)` = `O(2n + m)` = `O(n + m)`.

### Nested loops

Two loops that both run over the whole array give `O(n · n)` = `O(n²)`. The more interesting case is an inner loop that depends on the outer one, like counting every pair `(i, j)` with `i < j`:

```ts
function countPairs(n: number): number {
  let count = 0;
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) count++; // the inner loop shrinks
  }
  return count;
}

countPairs(1000); // 499500
```

The inner loop runs `n − 1` times, then `n − 2`, down to `0`. The sum is `(n − 1) + (n − 2) + ... + 1 = n(n − 1) / 2`. Expanded, that is `n²/2 − n/2`. Drop the constant and the smaller term and you get `O(n²)`. The `499500` above matches the formula for `n = 1000`.

People often see the inner loop "only running half the time" and guess `O(n log n)`. Half of `n²` is still `n²`.

### Loops with a fixed bound

```ts
function stamp(items: number[]): number {
  let s = 0;
  for (const x of items) {
    for (let k = 0; k < 100_000; k++) s += x; // always 100,000 times, independent of n
  }
  return s;
}
```

The inner loop runs 100,000 times no matter the input, so each outer iteration is `O(1)` and the whole function is `O(n)`. On my machine, with 1,000 items, a plain summing loop finishes in under 0.1 ms while `stamp` takes about 63 ms. Both `O(n)`, hundreds of times apart. The "theory and practice" section at the end picks this up.

## An intuition for `O(log n)`

A logarithm is the inverse of an exponent: `log₂ n` is how many times you multiply 2 to reach `n`, which is also **how many times you can halve `n` until it reaches 1**.

```ts
function halvings(n: number): number {
  let steps = 0;
  while (n > 1) {
    n = Math.floor(n / 2); // throw away half each step
    steps++;
  }
  return steps;
}

halvings(1_000_000); // 19
halvings(1_000_000_000); // 29
```

The input grew a thousand times and the step count went up by 10. That is why binary search over a billion items needs about 30 comparisons.

How to spot `O(log n)`: on each step, the remaining work **shrinks by a ratio** (half, a third...), not by a fixed amount. Removing 1 per step is `O(n)`. Halving per step is `O(log n)`.

Besides binary search, `log n` shows up in:

- The height of balanced trees (balanced BSTs, heaps): root to leaf is `O(log n)`.
- The number of digits in a number: `n` has about `log₁₀ n` digits, so a loop that peels off digits is `O(log n)`.
- Fast exponentiation: computing `base^exp` by halving the exponent.

```ts
function power(base: number, exp: number): number {
  let result = 1;
  while (exp > 0) {
    if (exp % 2 === 1) result *= base; // odd exponent: multiply in one more base
    base *= base; // square the base
    exp = Math.floor(exp / 2); // halve the exponent
  }
  return result;
}

power(3, 13); // 1594323, in 4 iterations instead of 13 multiplications
```

The log base does not matter in Big O. `log₂ n` and `log₁₀ n` differ by a constant (`log₂ n ≈ 3.32 · log₁₀ n`), and constants get dropped, so people just write `O(log n)`.

`O(n log n)` is `n` repetitions of an `O(log n)` task, or `log n` levels that each process `n` items. Merge sort is the second kind: split the array in half `log n` times, and each level merges `n` items in total.

## Best, average and worst case

The same algorithm can take very different step counts on different inputs. Linear search is the easiest example:

```ts
function linearSearch(items: number[], target: number): number {
  for (let i = 0; i < items.length; i++) {
    if (items[i] === target) return i; // stop as soon as we find it
  }
  return -1;
}
```

- **Best case**: the target is first. 1 step, `O(1)`.
- **Average case**: on average it sits in the middle. `n/2` steps, still `O(n)`.
- **Worst case**: last or missing. `n` steps, `O(n)`.

If you can give only one number, give the **worst case**. Never describe an algorithm by its best case: bubble sort is `O(n)` on an already sorted array, and nobody calls it an `O(n)` algorithm.

The average case is worth mentioning when it differs a lot from the worst case and is what you hit day to day:

| Algorithm | Average | Worst | When you hit the worst |
| --- | --- | --- | --- |
| `Map` / `Set` lookup | `O(1)` | `O(n)` | Too many colliding keys |
| Quick sort | `O(n log n)` | `O(n²)` | Repeatedly bad pivots |
| Insert into an unbalanced BST | `O(log n)` | `O(n)` | Inserting sorted data |

In an interview, when I say "a `Map` lookup is `O(1)`", I add "on average". That one word shows I know the worst case exists.

## Space complexity: what counts

Space complexity is the **extra** memory an algorithm allocates, relative to input size. By common convention:

- **The input does not count.** The array passed in existed before the function ran.
- **The output usually does not count**, unless the interviewer wants it to. Returning an `n`-item result is unavoidable and says nothing about the algorithm.
- **The call stack counts.** This is the one people miss.

Reversing an array in place only needs two index variables, so it is `O(1)` space:

```ts
function reverseInPlace(arr: number[]): void {
  let i = 0;
  let j = arr.length - 1;
  while (i < j) {
    [arr[i], arr[j]] = [arr[j], arr[i]]; // swap the two ends
    i++;
    j--;
  }
}
```

A recursive sum looks like it allocates nothing, but each call leaves a frame on the call stack until it hits the bottom:

```ts
function sumRecursive(arr: number[], i = 0): number {
  if (i === arr.length) return 0;
  return arr[i] + sumRecursive(arr, i + 1); // n frames stacked up
}

sumRecursive(new Array(200_000).fill(1)); // RangeError: Maximum call stack size exceeded
```

`n` frames is `O(n)` space. On Node 22, a 200,000-item array already overflows the stack. A loop keeps `O(n)` time with `O(1)` space.

Another trap is `slice` inside recursion. This binary search looks neat:

```ts
function containsSlice(sorted: number[], target: number): boolean {
  if (sorted.length === 0) return false;
  const mid = Math.floor(sorted.length / 2);
  if (sorted[mid] === target) return true;
  return sorted[mid] < target
    ? containsSlice(sorted.slice(mid + 1), target) // slice copies half the array: O(n)
    : containsSlice(sorted.slice(0, mid), target);
}
```

Every `slice` copies the remaining half. The copied items add up to `n/2 + n/4 + ...` ≈ `n`, so time becomes `O(n)`, no better than linear search. Space is `O(n)` too. The proper version keeps `lo` and `hi` indexes into the original array for `O(log n)` time and `O(1)` space.

## Complexity of recursion

For a recursive function, I picture the call tree and ask two questions: **how many child calls does each call make**, and **how deep does the tree go**.

Fibonacci written straight from the definition makes 2 child calls and goes `n` levels deep, so the call count is around `2ⁿ`:

```ts
let calls = 0;
function fib(n: number): number {
  calls++;
  return n < 2 ? n : fib(n - 1) + fib(n - 2); // each call spawns two more
}

fib(30); // calls = 2,692,537
```

Almost 2.7 million calls for the 30th number, because the same values get recomputed again and again: `fib(28)` is called from both `fib(30)` and `fib(29)`. Remember results (memoization) and each value is computed once:

```ts
function fibMemo(n: number, memo = new Map<number, number>()): number {
  if (n < 2) return n;
  const cached = memo.get(n);
  if (cached !== undefined) return cached; // already computed, return it
  const value = fibMemo(n - 1, memo) + fibMemo(n - 2, memo);
  memo.set(n, value);
  return value;
}

fibMemo(50); // 12586269025
```

Time drops to `O(n)`, with `O(n)` space for the `Map` plus the call stack. Memory traded for time, the same idea as in the fundamentals post. This is also the doorway into dynamic programming.

## Hidden costs in JavaScript

This is the part I find most useful when reviewing frontend code. A short line is not necessarily `O(1)`. All of these scan or copy the whole thing:

| Operation | Cost |
| --- | --- |
| `arr.includes(x)`, `indexOf`, `find`, `some` | `O(n)` |
| `arr.slice()`, `[...arr]`, `Array.from(arr)` | `O(n)` |
| `arr.shift()`, `arr.unshift(x)`, `splice` at the front | `O(n)` |
| `Object.keys(obj)`, `Object.entries(obj)` | `O(number of keys)` |
| `JSON.stringify(obj)`, `structuredClone(obj)` | `O(size of the data)` |
| `arr.sort()` | `O(n log n)` comparisons |
| `str.split("")`, `str + str2` | `O(string length)` |

Put one of these inside a loop and `O(n)` becomes `O(n²)`. The two patterns I run into most:

```ts
// Dedupe with includes: O(n²)
function dedupeSlow(items: number[]): number[] {
  const out: number[] = [];
  for (const x of items) if (!out.includes(x)) out.push(x); // includes scans all of out
  return out;
}

// Spread inside reduce: every step copies the whole accumulator, O(n²)
function doubleAllSlow(items: number[]): number[] {
  return items.reduce<number[]>((acc, x) => [...acc, x * 2], []);
}
```

Measured on Node 22:

| Task | Slow way | Fast way |
| --- | --- | --- |
| Dedupe 50,000 numbers | `includes`: ~670 ms | `new Set(items)`: ~2.5 ms |
| Double 20,000 numbers in `reduce` | `[...acc, x]`: ~1,150 ms | `acc.push(x)`: ~0.8 ms |

Both slow versions look tidy and "functional". With 50 items nobody notices. Once real data reaches tens of thousands of rows (an admin table, a log list, search results), the UI freezes for over a second.

## Theory and practice

Big O tells you the shape of growth. It does not tell you which code is faster at the size you actually have. A few things I keep in mind:

- **Constants still matter for small `n`.** `stamp` above is `O(n)` and still hundreds of times slower than a plain loop. `O(n²)` insertion sort beats merge sort on arrays of a few dozen items, which is why V8's TimSort uses insertion sort for short runs.
- **Contiguous memory is faster in practice.** Walking an array beats walking a linked list at the same `O(n)`, because the CPU prefetches the next cells into cache.
- **Measure before optimizing.** Big O rules out approaches that will never scale. Between two approaches with the same complexity, only measuring tells you.
- **Use the problem's limit on `n` to guess the target complexity.** The estimation table is in the Advanced section of [DSA fundamentals](/en/blog/dsa-fundamentals/).

## Explaining complexity in an interview

While preparing for interviews I realized understanding is not enough. You have to say it cleanly. I use this template:

1. **Name the variables**: "Let `n` be the number of orders and `m` the number of users."
2. **Point at the expensive part**: "The main loop runs `n` times, and each `Map` lookup is `O(1)` on average."
3. **State both results**: "So time is `O(n + m)`, and space is `O(m)` for the `Map`."
4. **Mention the trade-off if there is one**: "If extra memory is not allowed, sort first and use two pointers for `O(n log n)` time."

Interviewers ask about complexity mostly to check that you understand the code you just wrote rather than a memorized solution. Steps 1 and 2 are the proof.

## Check yourself

Guess before reading the answers below.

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
  return [...words].sort(); // comparing two strings costs O(L)
}

// D
function d(nums: number[]): boolean {
  for (let i = 0; i < nums.length; i++) {
    if (nums.indexOf(nums[i]) !== i) return true;
  }
  return false;
}
```

Answers:

- **A**: `O(log n)` time. `i` triples every step, so it runs `log₃ n` times. The base does not matter.
- **B**: `O(r · c)` for `r` rows and `c` columns. `O(n²)` is only right if the grid is square and you said what `n` is.
- **C**: `O(n log n · L)` time and `O(n)` space for the copy (plus whatever the sort itself uses). Forgetting `L` is a common slip when sorting strings.
- **D**: `O(n²)` worst case, because `indexOf` sits inside the loop. The best case is `O(1)` when the first two items match, but as covered above, the best case does not describe an algorithm.

:::advanced
### O, Ω and Θ

Formally, `f(n) = O(g(n))` means there are constants `c > 0` and `n₀` such that `f(n) ≤ c · g(n)` for all `n ≥ n₀`. So `g` is an **upper bound**. By this definition, linear search "is" `O(n²)` too, just with a very loose bound.

- `Ω(g(n))` is a lower bound: `f(n) ≥ c · g(n)` for large enough `n`.
- `Θ(g(n))` is a tight bound: both `O` and `Ω`.

Among programmers, "Big O" usually carries the meaning of `Θ`: the tightest bound you can prove. When people say "merge sort is `O(n log n)`", they mean `Θ(n log n)`. Knowing the difference is enough to answer if asked. In conversation, use `O` like everyone else.

A common mix-up: worst/best case and `O`/`Ω` are separate axes. "Worst case" picks **which input**. `O`/`Ω`/`Θ` describe **the step-count function** for that input. Quick sort's worst case is `Θ(n²)` and its average case is `Θ(n log n)`.

### Amortized: proving `push` is `O(1)`

The fundamentals post says `push` on a dynamic array is amortized `O(1)`. Here is the concrete reason. Say the array starts with capacity 1 and doubles whenever it is full. Over `n` pushes, copies happen at sizes 1, 2, 4, ..., up to the largest power of 2 below `n`. The total copied is `1 + 2 + 4 + ... < 2n`. Spread across `n` pushes, each push pays fewer than 2 extra copies: a constant.

A quick simulation to check:

```ts
function copiesForPushes(pushes: number, grow: (cap: number) => number): number {
  let capacity = 1;
  let size = 0;
  let copies = 0;
  for (let k = 0; k < pushes; k++) {
    if (size === capacity) {
      copies += size; // copy everything into the new buffer
      capacity = grow(capacity);
    }
    size++;
  }
  return copies;
}

copiesForPushes(1_000_000, (c) => c * 2); // 1,048,575, about 1.05 copies per push
copiesForPushes(1_000_000, (c) => c + 1000); // 499,501,000, about 500 copies per push
```

Growing by a **ratio** (doubling) gives amortized `O(1)`. Growing by a **fixed amount** (1000 more slots) gives amortized `O(n)`, because total copies scale with `n²/1000`. Same idea as `log n` above: a ratio behaves completely differently from a fixed amount.

Amortized is not the same as average case. Average case averages over **different inputs** and you can get unlucky. Amortized is a guarantee for **the whole sequence of operations** on any input: `n` pushes always cost `O(n)` in total.

### The master theorem, short version

For a divide-and-conquer function of the form `T(n) = a · T(n / b) + O(nᵈ)` (split into `a` subproblems of size `n/b`, spending `nᵈ` to split and combine):

- `a < bᵈ`: `O(nᵈ)`, combining dominates.
- `a = bᵈ`: `O(nᵈ log n)`.
- `a > bᵈ`: `O(n^(log_b a))`, the subproblems dominate.

Merge sort: `a = 2`, `b = 2`, `d = 1`, the middle case, `O(n log n)`. Binary search: `a = 1`, `b = 2`, `d = 0`, also the middle case, `O(log n)`. The `containsSlice` version above has `d = 1` because `slice` costs `O(n)`: `a = 1 < 2¹`, so `O(n)`, which matches the hand analysis.

### `BigInt` is not `O(1)`

The "arithmetic is `O(1)`" assumption breaks for arbitrarily large numbers. I measured `BigInt` multiplication on Node 22:

| Digits | One multiplication |
| --- | --- |
| 10,000 | ~0.1 ms |
| 100,000 | ~1.4 ms |

Ten times the digits, about fourteen times the time. If your algorithm accumulates a growing `BigInt` in a loop (say, computing 10,000 factorial), the real complexity is well above the loop count.
:::

## Further reading

- [DSA fundamentals](/en/blog/dsa-fundamentals/): complexity tables for the common structures and algorithms, plus 5 problem-solving patterns.
- [Data structures in TypeScript](/en/blog/data-structures-in-typescript/): implementing each structure yourself and seeing where its complexity comes from.

My practice routine for this is simple. After solving each LeetCode or HackerRank problem, I write one comment line with the time and space complexity and the reason. After a few dozen problems, saying it out loud in an interview comes much more naturally.
