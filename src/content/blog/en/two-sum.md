---
title: "Two Sum: From Brute Force and Hash Map to Two Pointers and 3Sum"
seoTitle: "Two Sum in DSA: From Brute Force to Hash Map and Variants"
description: "A complete walkthrough of the DSA Two Sum problem in TypeScript: clarifying constraints, O(n²) brute force, O(n) one-pass hash map, O(1)-space two pointers, Node 22 benchmarks, common edge cases, and follow-ups including Two Sum II, 3Sum, streaming Two Sum, and k-Sum."
pubDate: 2026-12-24T22:00:00+07:00
category: dsa
tags: [dsa, algorithms, hash-table, two-pointers, typescript]
---

:::tldr
- Core problem: given an integer array `nums` and an integer `target`, return two indices `i !== j` where `nums[i] + nums[j] === target`.
- **Brute force**: nested loops starting at `j = i + 1`, `O(n²)` time, `O(1)` space. Useful as a correctness baseline for testing.
- **One-pass hash map (`Map`)**: reframe the search as "have we seen `complement = target - nums[i]`?". Look up before inserting to get `O(n)` time, `O(n)` space, and automatic protection against reusing the same element.
- **Two pointers**: when the array is **already sorted**, walk inward from both ends in `O(n)` time and `O(1)` auxiliary space.
- Measured on Node 22 at `n = 50,000` (worst case): brute force takes ~1.5 s, `Object.create(null)` ~28–39 ms, `Map` ~10–12 ms, and two pointers on a sorted array under 1 ms.
- Common interview follow-ups: all unique value pairs, **3Sum** (`O(n²)`), **streaming Two Sum** (`add`/`find`), **k-Sum**, and prefix-sum problems like **Subarray Sum Equals K**.
:::

In [DSA Fundamentals](/en/blog/dsa-fundamentals/), I mentioned **Two Sum** for about ten lines as a quick example of the time-space trade-off. In practice it is the opening problem on almost every algorithm list (LeetCode #1), and interviewers love using it as a launchpad for two or three follow-up questions.

A common habit is memorizing the 6-line `Map` snippet and moving on. Then the interviewer tweaks one constraint ("the array is sorted, can you do `O(1)` space?", "return all unique pairs", "now extend it to three numbers") and everything stalls.

This post walks through the full life cycle of Two Sum in TypeScript: reading the constraints, the three core approaches, the edge cases that break careless implementations, and the follow-up problems built directly on top of it. Every snippet and timing number below was run on Node 22. Use **TL;DR** for a quick review, or switch to **Advanced** for **k-Sum** and why `Map` beats plain objects on negative keys in V8.

## Clarify the constraints before writing code

The classic statement is short: given an array of integers `nums` and an integer `target`, return two indices `[i, j]` (`i !== j`) such that `nums[i] + nums[j] === target`.

In a real interview, several assumptions are left unstated on purpose. I always clarify these before typing:

- **Is the array sorted?** If yes, two pointers solves it without the `O(n)` hash map.
- **Return indices or values?** Sorting changes element positions, so returning original indices after a sort requires carrying indices along.
- **Are negative numbers, zero, and duplicates allowed?** Negative values mean you cannot skip elements larger than `target`.
- **Is there guaranteed to be one solution, or can there be zero or many?** That determines the return type (`[number, number] | null` vs a list of pairs).
- **Can we mutate the input array?** If not, sorting requires copying first.

Each answer points to a different algorithm:

```mermaid
flowchart TD
    A["Two Sum problem"] --> B{"Is the array sorted?"}
    B -- "Yes" --> C["Two pointers: O(n) time, O(1) space"]
    B -- "No" --> D{"Need one index pair or all value pairs?"}
    D -- "One index pair" --> E["One-pass Map: O(n) time, O(n) space"]
    D -- "All unique pairs, 3Sum, or k-Sum" --> F["Sort + Two pointers: O(n log n) or higher"]
    D -- "Streaming data (add/find)" --> G["Class with frequency Map or sums Set"]
```

## Approach 1: Brute force as a correctness baseline

The most direct solution checks every pair `(i, j)` with `i < j`:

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

Starting the inner loop at `j = i + 1` instead of `0` handles two things at once: you never pair an element with itself (`i === j`), and you never check `(i, j)` and `(j, i)` twice.

In the worst case it runs `n * (n - 1) / 2` checks, which simplifies to `O(n²)` time (see [Big O from First Principles](/en/blog/big-o-notation/) for why the constant and lower-order term drop). Auxiliary space is `O(1)`.

Brute force is too slow for large inputs, yet it earns its keep while practicing: I use it as a reference oracle to fuzz-test optimized versions against 500 random arrays.

## Approach 2: One-pass hash map `O(n)`

The inner loop in brute force repeats one question over and over: "is `target - nums[i]` somewhere in the rest of the array?" Scanning linearly costs `O(n)` every time.

Store each number we have **already visited** in a `Map` along with its index, and the question "have we seen the `complement = target - nums[i]`?" drops to `O(1)` average time:

```ts
function twoSum(nums: number[], target: number): [number, number] | null {
  const seen = new Map<number, number>(); // value -> index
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

The order of `seen.get(...)` and `seen.set(...)` matters more than it looks. Trace `nums = [3, 2, 4]`, `target = 6`:

| Step (`i`) | `nums[i]` | `complement` (`6 - nums[i]`) | `seen` before lookup | Lookup result | `seen` after step |
| --- | --- | --- | --- | --- | --- |
| 0 | `3` | `3` | `{}` | `undefined` | `{ 3 -> 0 }` |
| 1 | `2` | `4` | `{ 3 -> 0 }` | `undefined` | `{ 3 -> 0, 2 -> 1 }` |
| 2 | `4` | `2` | `{ 3 -> 0, 2 -> 1 }` | `1` -> return `[1, 2]` | — |

If you flipped those two lines and inserted `nums[i]` before checking, step `i = 0` would insert `3 -> 0`, immediately find `3` at index `0`, and return `[0, 0]`, reusing the same element twice.

When the input genuinely contains a duplicate answer like `nums = [3, 3]`, `target = 6`:
- At `i = 0`: `seen` is empty, lookup misses, then we store `3 -> 0`.
- At `i = 1`: lookup finds `3` at index `0` and returns `[0, 1]`.

That is also why the **one-pass** version beats the **two-pass** version (filling the `Map` first, then scanning again). Two-pass does extra work, requires a `j !== i` guard, and cannot exit early when the answer sits near the front.

Time complexity is `O(n)` on average, and space complexity is `O(n)` in the worst case (pair at the end, or no pair exists).

### Why `Map` instead of a plain object `{}`?

Many TypeScript solutions write `const seen: Record<number, number> = {}`. It passes basic tests, but carries traps I covered in [Data Structures in TypeScript](/en/blog/data-structures-in-typescript/): numeric object keys are coerced to strings (`seen[-3]` becomes `seen["-3"]`), and negative numbers cannot live in V8's fast integer elements store. The benchmark below shows the cost clearly.

## Approach 3: Two pointers on a sorted array

Now suppose `nums` is already sorted in non-decreasing order (LeetCode 167, **Two Sum II**). We can drop the `Map` completely. Put `left` at the start and `right` at the end, then walk inward:

```ts
function twoSumSorted(nums: number[], target: number): [number, number] | null {
  let left = 0;
  let right = nums.length - 1;
  while (left < right) {
    const sum = nums[left] + nums[right];
    if (sum === target) return [left, right];
    if (sum < target) left++; // sum is too small, need a larger left value
    else right--;             // sum is too large, need a smaller right value
  }
  return null;
}

twoSumSorted([1, 3, 4, 6, 9, 11], 13); // [2, 4] because 4 + 9 = 13
```

Why is it safe to discard `left` or `right` at each step without missing a valid pair?

Look at the case where `nums[left] + nums[right] < target`. Because the array is sorted, `nums[right]` is already the **largest** remaining value in `[left..right]`. If pairing `nums[left]` with the largest available number still falls short of `target`, pairing `nums[left]` with any earlier element can only be smaller. So `left` can never be part of a valid pair in the remaining range, and advancing `left++` loses nothing.

The `sum > target` branch is symmetric: `nums[right]` paired with the smallest remaining value (`nums[left]`) already exceeds `target`, so `right--` is safe.

Every iteration shrinks `right - left` by 1. Total complexity is `O(n)` time and `O(1)` auxiliary space.

What if the array is **unsorted** and you still want original indices via two pointers? You have to build `[value, originalIndex]` pairs and sort them, costing `O(n log n)` time and `O(n)` space, strictly worse than `Map`. Keep `Map` for unsorted Two Sum; save sort plus two pointers for unique-pair variants, 3Sum, and k-Sum.

## Complexity comparison and Node 22 benchmarks

| Approach | Time | Auxiliary space | Needs sorted input | Returns original indices | Best used when |
| --- | --- | --- | --- | --- | --- |
| Brute force | `O(n²)` | `O(1)` | No | Yes | Very small `n`, or as a test oracle |
| One-pass `Map` | `O(n)` average | `O(n)` | No | Yes | Standard unsorted Two Sum |
| Sort + Two pointers | `O(n log n)` | `O(n)` (with indices) or `O(1)`\* | Sorts internally | Needs index tracking | All unique value pairs, 3Sum, k-Sum |
| Two pointers | `O(n)` | `O(1)` | Yes | Yes | Input is already sorted (Two Sum II) |

\* When mutating the input is allowed and only values are returned (plus `O(log n)` stack space depending on the engine's sort implementation).

I benchmarked all four on Node 22 with `n = 50,000`, mixing negative and positive integers and placing the only valid pair in the last two slots (worst case):

| Implementation (`n = 50,000`, worst case) | Measured time |
| --- | --- |
| Brute force (`O(n²)`) | ~1,567 ms (~1.5 s) |
| Sort `[val, idx]` pairs + two pointers (`O(n log n)`) | ~17–32 ms |
| Hash table with `Object.create(null)` (`O(n)`) | ~28–39 ms |
| One-pass `Map` (`O(n)`) | ~10–12 ms |
| Two pointers on a sorted array (`O(n)`) | < 1 ms |

The gap between `Map` (~10–12 ms) and `Object.create(null)` (~28–39 ms) is worth noting: both are `O(n)`, yet `Map` runs nearly 3× faster once negative keys show up. Meanwhile, two pointers on a sorted array finishes in under a millisecond because it allocates nothing and scans contiguous memory linearly, which CPU caches love.

## Edge cases that break quick implementations

Before calling a solution done, I run through this checklist:

1. **Pairing an element with itself (`nums = [3, 2, 4]`, `target = 6`):** look up `complement` before calling `seen.set(nums[i], i)` so you never return `[0, 0]`.
2. **Duplicate values forming the answer (`nums = [3, 3]`, `target = 6`):** one-pass `Map` returns `[0, 1]` naturally. The same lookup-before-insert order works with a `Set` if you only need a boolean.
3. **Negative numbers and zero (`nums = [-3, 4, 3, 90]`, `target = 0`):** never add a shortcut like `if (nums[i] > target) continue;`, because a number larger than `target` plus a negative number can still equal `target`.
4. **Duplicates that are not the pair (`nums = [1, 1, 5]`, `target = 6`):** `seen.set(1, 1)` overwrites index `0` with `1`. When `5` arrives, returning `[1, 2]` is still valid. You only need `Map<number, number[]>` if the problem asks for **every index pair**.
5. **Empty or single-element arrays (`[]`, `[5]`):** the loop exits cleanly and returns `null`.
6. **JavaScript's default `sort()` trap:** `[10, 2, -5].sort()` produces `[-5, 10, 2]` because it compares elements as strings. Always pass `(a, b) => a - b`.

## Interview follow-ups built on Two Sum

Once the core invariants are clear, most follow-up problems fall into place quickly.

### 1. Return all unique value pairs

Now the prompt asks for **every distinct value pair** `[a, b]` summing to `target`, with no duplicate pairs. For `nums = [1, 5, 3, 3, 5, 1, 2, 4]` and `target = 6`, the answer is `[[1, 5], [2, 4], [3, 3]]`.

Sort plus two pointers shines here because identical values sit side by side, so skipping duplicates takes two short `while` loops:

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
      // skip duplicate values so the same pair is not added twice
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

This builds straight on `twoSumAllPairs`. Sort the array, fix the first number `sorted[i]`, and run sorted two pointers on `[i + 1 .. n - 1]` with a new target of `target - sorted[i]`:

```ts
function threeSum(nums: number[], target = 0): [number, number, number][] {
  const sorted = [...nums].sort((a, b) => a - b);
  const out: [number, number, number][] = [];

  for (let i = 0; i < sorted.length - 2; i++) {
    if (i > 0 && sorted[i] === sorted[i - 1]) continue; // skip duplicate first value
    if (sorted[i] + sorted[i + 1] + sorted[i + 2] > target) break; // early pruning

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

Time complexity is `O(n²)` (sorting is `O(n log n)`, dominated by the nested loop). The early break `sorted[i] + sorted[i + 1] + sorted[i + 2] > target` leaves worst-case Big-O unchanged, while cutting off the loop as soon as the three smallest remaining numbers already exceed `target`.

### 3. Streaming Two Sum (`add` and `find`)

The data-structure design variant (LeetCode 170): build a class that supports `add(value)` and `find(target)`.

Here the choice depends on your read/write ratio:

- **Write-heavy (`add` `O(1)`, `find` `O(n)`):** store a frequency `Map<number, number>`. On `find(target)`, iterate the keys and check `need = target - num`. When `need === num`, require `count >= 2`.
- **Read-heavy (`add` `O(n)`, `find` `O(1)`):** on each `add(x)`, add `x` to every previously seen number and store the results in a `Set` of valid sums. `find(target)` becomes `sums.has(target)`, at the cost of up to `O(n²)` memory.

The `O(1)`-write design is usually the safer default on memory:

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
stream.find(6); // false, only one 3 so far
stream.add(3);
stream.find(6); // true, 3 + 3 = 6
```

### 4. The same complement pattern in Subarray Sum Equals K

People often study prefix sums in a separate silo, even though the core lookup is identical to Two Sum.

Problem: count contiguous subarrays whose sum equals `k` (LeetCode 560). Let `prefix[i]` be the running sum from index `0` to `i`. The subarray `(j..i]` sums to `k` if and only if:

```
prefix[i] - prefix[j] = k   <=>   prefix[j] = prefix[i] - k
```

It is the exact complement lookup from Two Sum, storing running prefix counts instead of raw element indices:

```ts
function subarraySum(nums: number[], k: number): number {
  const countByPrefix = new Map<number, number>([[0, 1]]); // empty prefix has sum 0
  let prefix = 0;
  let total = 0;
  for (const n of nums) {
    prefix += n;
    total += countByPrefix.get(prefix - k) ?? 0;
    countByPrefix.set(prefix, (countByPrefix.get(prefix) ?? 0) + 1);
  }
  return total;
}

subarraySum([1, 2, 3], 3); // 2 ([1, 2] and [3])
```

The same split shows up in **Two Sum IV on a BST**: either traverse with DFS and a complement `Set` (`O(n)` time, `O(n)` space), or run two lazy in-order iterators (forward and reverse) to mirror two pointers in `O(h)` space, where `h` is the tree height.

## A few fun facts that make Two Sum stick

Formulas fade after a couple of weeks. A handful of mental pictures stick much longer, and they make reconstructing the code in an interview effortless.

### 1. Handshakes in a room vs checking a sign-in sheet

The `n * (n - 1) / 2` pairs in brute force are literally the classic handshake problem: `n` people in a room, each shaking hands with everyone else once.

At `n = 50,000` from the benchmark above, that is **1,249,975,000** handshakes (nearly 1.25 billion additions). A `Map` changes the rules: every person walks in, checks a sign-in sheet to see if their partner has arrived yet, and writes their own name down if not. That takes at most **50,000 lookups**, almost **25,000× fewer** operations than shaking every hand.

### 2. Turning two unknowns into one

Hearing "find two numbers that sum to `target`" pushes your brain toward pairs, which leads straight to nested loops.

Shift the question slightly: standing at `nums[i]`, you are really looking for **one specific number** whose value you already know (`target - nums[i]`). Whenever a problem shrinks from "pair two unknowns" to "have we already seen this exact value?", your first instinct should be a **hash table (`Map` / `Set`)**. That same shift immediately exposes `Subarray Sum Equals K` above.

### 3. Two pointers is a staircase walk on an `n × n` matrix

It is easy to memorize "sum too small, move `left++`; sum too big, move `right--`" and forget why it cannot miss an answer. Picture the addition table `nums[r] + nums[c]` for the sorted array `[1, 3, 4, 6, 9, 11]` (showing `r < c`), with `target = 13`:

```
      c=1   3   4   6   9  11
r=1 |   .   4   5   7  10 [12]  12 < 13 -> drop row r=1
r=3 |   .   .   7   9 [12][14]  14 > 13 -> drop col c=11; 12 < 13 -> drop row r=3
r=4 |   .   .   .  10 [13] 15   13 === 13 -> hit (4 + 9)
r=6 |   .   .   .   .  15  17
r=9 |   .   .   .   .   .  20
```

Every row increases left to right, and every column increases top to bottom. Starting at the top-right corner `(left = 0, right = n - 1)`: if the sum is under `13`, everything to the left in that row is even smaller, so the entire row is gone (`left++`). If the sum exceeds `13`, everything below in that column is even larger, so the entire column is gone (`right--`).

Each `O(1)` step eliminates a full row or column, so the walk finishes in at most `n` steps instead of checking `n²` cells. Better yet, this is the exact **staircase search** used to find a value in a row-and-column-sorted 2D matrix (LeetCode 240). Master sorted Two Sum and you already know that matrix problem too.

### 4. Adding one more number hits a famous complexity wall (the 3SUM conjecture)

Two Sum drops cleanly from `O(n²)` to `O(n)` with a `Map`. Almost everyone who moves on to **3Sum** (`O(n²)`) wonders: "can I add another `Map` or clever trick to push 3Sum down to `O(n log n)`?"

Save yourself the detour. In complexity theory, the **3SUM conjecture** states that general 3Sum likely has no truly subquadratic `O(n^(2 - ε))` algorithm. It took until 2014 for Grønlund and Pettie to shave off even a polylogarithmic factor (`O(n² / (log n / log log n)^(2/3))`), a theoretical result with heavy overhead. Once your 3Sum solution runs in `O(n²)`, you are already at the practical ceiling.

:::advanced
### Generalizing to k-Sum (`O(n^(k-1))`)

If an interviewer pushes further to **4Sum** or general **k-Sum**, the same recursive reduction brings `k` down to the `k = 2` base case (two pointers on the sorted array). At each level, we prune early if `k` copies of the smallest remaining element already exceed `remTarget`, or `k` copies of the largest still fall short.

```ts
function kSum(nums: number[], target: number, k: number): number[][] {
  const sorted = [...nums].sort((a, b) => a - b);

  function solve(start: number, remK: number, remTarget: number): number[][] {
    const res: number[][] = [];
    const n = sorted.length;
    if (start >= n || remK < 2 || n - start < remK) return res;

    // early pruning using the smallest and largest remaining values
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

Time complexity is `O(n^(k-1))` (for `k = 2`, the sort dominates at `O(n log n)`; for `k >= 3`, the recursion dominates). Call stack depth is `O(k)`.

### Why `Map` beats `{}` on negative keys in V8

In the `n = 50,000` benchmark above, `Object.create(null)` ran nearly 3× slower than `Map`. The reason is how V8 stores object keys:

- Non-negative integer keys (`0, 1, 2...`) can live in the **elements backing store** (an integer-indexed store), which is fairly fast.
- Negative integers (`-1`, `-7`) or very large integers are coerced to **strings** (`"-1"`, `"-7"`). V8 routes them into a **properties dictionary** (a string-keyed hash table), paying for number-to-string conversion and string hashing on every lookup and write.
- `Map` hashes `number` keys directly without string conversion and backs them with an ordered hash table tuned for frequent inserts and lookups.

One extra detail: `Map` compares keys using **SameValueZero**, so `-0` and `+0` map to the same entry, matching arithmetic addition in Two Sum.

### Integer overflow and `Number.MAX_SAFE_INTEGER`

If you have solved Two Sum in Java or C++, you have probably seen `nums[i] + nums[j]` overflow a 32-bit signed `int` (above `2^31 - 1`), forcing a cast to `long`.

JavaScript avoids 32-bit overflow because `number` is a 64-bit IEEE-754 float, representing every integer accurately from `-(2^53 - 1)` to `2^53 - 1` (`Number.MAX_SAFE_INTEGER`, around `9 × 10^15`). For standard DSA constraints (`|nums[i]| ≤ 10^9`), `nums[i] + nums[j]` stays safely exact. You only need `BigInt` when working with true 64-bit integers (such as Snowflake IDs or large-number math beyond `2^53 - 1`).
:::

## Presenting Two Sum in an interview

When this problem (or a question with Two Sum at its core) comes up in an interview, I keep the presentation to four quick steps:

1. Ask 2–3 clarifying questions first: is the input sorted, can it contain duplicates or negatives, and should we return indices or values?
2. Mention the `O(n²)` / `O(1)` brute force briefly to confirm the problem statement, without spending time coding it unless asked.
3. Jump straight to the matching optimal solution: one-pass `Map` for unsorted arrays, two pointers for sorted arrays. State the key invariant out loud (lookup before insert for `Map`; why discarding one end cannot skip a valid pair for two pointers).
4. Dry-run at least two inputs by hand: a normal case and a tricky edge case like `[3, 2, 4], 6` or `[3, 3], 6`.

If you are working through DSA foundations systematically, see [DSA Fundamentals](/en/blog/dsa-fundamentals/), [Big O from First Principles](/en/blog/big-o-notation/), and [Data Structures in TypeScript](/en/blog/data-structures-in-typescript/).
