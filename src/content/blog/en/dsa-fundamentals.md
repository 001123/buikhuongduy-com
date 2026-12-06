---
title: "DSA Fundamentals: Big-O, the Core Data Structures and 5 Problem-Solving Patterns"
seoTitle: "DSA Fundamentals: Big-O, Data Structures and Algorithms"
description: "A refresher on data structures and algorithms (DSA) for developers: reading Big-O, arrays, linked lists, stacks, queues, hash tables, trees, heaps, graphs, searching, sorting, BFS/DFS and 5 problem-solving patterns, with tested TypeScript code."
pubDate: 2026-12-06T00:30:00+07:00
category: dsa
tags: [dsa, algorithms, data-structures, big-o, typescript]
---

:::tldr
- A **data structure** is how data is laid out in memory. An **algorithm** is the steps that turn input into output. Pick the right structure and the algorithm usually gets simpler on its own.
- **Big-O** describes how the step count grows as `n` grows, ignoring constants and lower-order terms. From fast to slow: `O(1)`, `O(log n)`, `O(n)`, `O(n log n)`, `O(n²)`, `O(2ⁿ)`.
- Arrays read by index in `O(1)` and insert in the middle in `O(n)`. Linked lists are the opposite. Hash tables (`Map`, `Set`) look up in `O(1)` on average.
- A stack is LIFO (undo, the call stack, bracket matching). A queue is FIFO (task queues, BFS). A heap gives you the min or max fast (Top-K). A balanced BST keeps ordered data at `O(log n)`.
- Binary search is `O(log n)` and needs a sorted array. The best general-purpose sorts for large data are `O(n log n)`.
- BFS uses a queue and finds shortest paths in unweighted graphs. DFS uses a stack or recursion, going deep before backtracking.
- Five patterns that show up again and again: two pointers, sliding window, divide and conquer, greedy, dynamic programming.
:::

After taking the [HackerRank Problem Solving certifications](/en/blog/hackerrank-problem-solving-certification/), I noticed my DSA knowledge was scattered. I remembered how to solve individual problems, but I lacked a single map telling me which structure to reach for when. So I wrote the basics down again, in an order that is easy to review.

This post is for beginners, or for people who have been coding for a while and want to reorganize what they know. The code is TypeScript, and every snippet was run on Node 22. If you only want a quick review, hit **TL;DR**. For the deeper parts (amortized cost, hash flooding, writing your own heap...), pick **Advanced**.

## Two definitions first

A **data structure** is a way of organizing data in memory so it can be read or updated quickly. Arrays, `Map`, trees and graphs are all data structures.

An **algorithm** is a finite, well-defined sequence of steps that takes input and produces output. Binary search, merge sort and BFS are algorithms.

The two go together. Say you want to know whether an array has a duplicate. Comparing every pair costs `O(n²)`. Switch to a `Set` and one loop is enough:

```ts
function hasDuplicate(nums: number[]): boolean {
  const seen = new Set<number>();
  for (const n of nums) {
    if (seen.has(n)) return true; // seen this number before
    seen.add(n);
  }
  return false;
}

hasDuplicate([3, 1, 4, 1]); // true
```

The algorithm barely changed. Changing the data structure was enough to go from `O(n²)` to `O(n)`.

## Big-O: count steps, not seconds

Running time in seconds depends on the CPU, the language, even how hot the machine is. Big-O ignores all of that and asks one question: **when `n` doubles, how does the step count grow?**

The simplification rule: drop constants and lower-order terms. `3n² + 5n + 10` becomes `O(n²)`, because once `n` is large, `n²` dominates everything else.

| Notation | Name | Example | At n = 1 million |
| --- | --- | --- | --- |
| `O(1)` | Constant | `arr[i]`, `map.get(key)` | 1 step |
| `O(log n)` | Logarithmic | Binary search | ~20 steps |
| `O(n)` | Linear | One loop over an array | 1 million steps |
| `O(n log n)` | Linearithmic | Merge sort, `Array.prototype.sort` | ~20 million steps |
| `O(n²)` | Quadratic | Two nested loops, bubble sort | 1 trillion steps |
| `O(2ⁿ)` | Exponential | Naive recursive Fibonacci, every subset | Won't finish |

The last column is why Big-O matters. With a million items, the gap between `O(n log n)` and `O(n²)` is the gap between tens of milliseconds and hours.

Big-O also describes **extra memory (space complexity)**: `hasDuplicate` above uses `O(n)` memory for its `Set`.

### Trading memory for time

Most real-world optimization means spending memory to run faster. Take the classic "find two numbers that add up to `target`". Two loops give `O(n²)` time and `O(1)` memory. Add a `Map` of numbers already seen and you get `O(n)` time for `O(n)` memory:

```ts
function twoSum(nums: number[], target: number): [number, number] | null {
  const indexOf = new Map<number, number>(); // value -> index
  for (let i = 0; i < nums.length; i++) {
    const j = indexOf.get(target - nums[i]);
    if (j !== undefined) return [j, i];
    indexOf.set(nums[i], i);
  }
  return null;
}

twoSum([3, 8, 11, 5], 13); // [1, 3] because 8 + 5 = 13
```

Caches, memoization and database indexes are all the same idea.

## Arrays and linked lists

An **array** stores its elements next to each other in memory. Knowing where the first element lives, you can compute the address of element `i` directly, so `arr[i]` is `O(1)`. Contiguous memory also plays well with the CPU cache, so looping over an array is fast in practice.

The weak spot: inserting or deleting at the front or in the middle means shifting everything after it, which costs `O(n)`.

```
Array (contiguous):      [12][25][37][49]     arr[2] -> 37 immediately
                          0   1   2   3

Linked list:             12 -> 25 -> 37 -> null    to reach 37, start from 12
```

A **linked list** is made of nodes scattered around memory. Each node holds a value and a pointer to the next node (singly linked), or to both neighbors (doubly linked). Inserting or deleting at the head, or right after a node you already hold, just rewires a few pointers: `O(1)`. In exchange there is no index, so finding element `i` means walking from the head: `O(n)`.

In JavaScript I almost always use arrays. Linked lists show up in exercises and inside libraries (an LRU cache, for example, pairs a doubly linked list with a `Map`).

## Stacks and queues

A **stack** is last in, first out (LIFO). `push`, `pop` and `peek` are all `O(1)`. You use stacks every day: the Undo button, the JavaScript call stack, the browser's Back button.

Bracket matching is the cleanest example:

```ts
function isBalanced(s: string): boolean {
  const pairs: Record<string, string> = { ")": "(", "]": "[", "}": "{" };
  const stack: string[] = [];
  for (const ch of s) {
    if (ch === "(" || ch === "[" || ch === "{") stack.push(ch);
    else if (ch in pairs) {
      // a closing bracket must match the most recent opening one
      if (stack.pop() !== pairs[ch]) return false;
    }
  }
  return stack.length === 0; // leftover opening brackets mean unbalanced
}

isBalanced("{[()]}"); // true
isBalanced("([)]"); // false
```

A **queue** is first in, first out (FIFO). `enqueue` adds at the back and `dequeue` takes from the front, ideally both in `O(1)`. Use it for task queues, buffers, and BFS later in this post.

A JavaScript trap: `array.shift()` is `O(n)` because it shifts the whole array. I drained 100,000 items with `shift()` on Node 22 and it took about 0.7 seconds. The simple fix is to keep a `head` index and move it forward, as in the BFS snippet below.

## Hash tables: `Map` and `Set`

A hash table runs a **hash function** to turn a key into an index in an underlying array, then stores the key–value pair there. Lookup, insert and delete are all `O(1)` on average.

Two different keys can hash to the same index. That is a **collision**. The two main fixes: each slot holds a small list (chaining), or you probe for the next free slot (open addressing).

In JavaScript, `Map` and `Set` are hash tables. They are the structures I use most: counting frequencies, removing duplicates, looking things up by id, caching. If you keep only one tip from this post, make it this one: **when you see a nested loop that only checks "is it in there?", try replacing the inner loop with a `Map` or `Set`**.

:::advanced
### Dynamic arrays and amortized cost

`push` on a JavaScript array counts as `O(1)`, even though the engine occasionally allocates a bigger buffer (usually about 1.5 to 2 times larger) and copies everything over. That copy costs `O(n)`, but it happens so rarely that spread across every `push` it is still constant per call. This is called **amortized O(1)**.

Practical consequence: if you know the size up front, `new Array(n)` or a typed array (`Int32Array`) avoids the reallocations, and for integers it is far more compact too.

### Hash tables have an `O(n)` worst case

The `O(1)` of a hash table is an **average**. If many keys land in the same slot, lookups degrade to `O(n)`. Attackers have used this (hash flooding): send thousands of deliberately colliding keys to slow a server to a crawl. That is why modern runtimes hash strings with a random seed.

One more detail people forget: `Map` compares keys with SameValueZero. Object keys are compared **by reference**, so `map.get({ id: 1 })` never finds a different `{ id: 1 }` object you `set` earlier. To look up by content, build a string key yourself, for example `` `${x},${y}` ``.
:::

## Trees and binary search trees

A tree has one root, parent and child nodes, and leaves with no children. The DOM, a folder tree and the TypeScript AST are all trees.

A **binary search tree (BST)** adds one rule: everything on the left is smaller than the parent, everything on the right is larger.

```
            50
          /    \
        30      70
       /  \    /  \
      20  40  60  80
```

To find 60: compare with 50, it is larger, go right. Compare with 70, it is smaller, go left. Found 60. Each step throws away half of the remaining nodes, so search, insert and delete average `O(log n)`.

Watch out: insert already-sorted data (10, 20, 30...) into a plain BST and it collapses into a straight line, and every operation becomes `O(n)`. Real systems use self-balancing trees such as AVL or Red-Black trees.

The four traversals worth remembering:

| Traversal | Order | Use it for |
| --- | --- | --- |
| Preorder | Root, left, right | Copying or serializing a tree |
| Inorder | Left, root, right | On a BST, gives sorted output (tree above: 20, 30, 40, 50, 60, 70, 80) |
| Postorder | Left, right, root | Deleting a tree, computing from leaves up (e.g. folder sizes) |
| Level-order | Level by level, left to right | Uses a queue, same idea as BFS |

## Heaps and graphs

A **heap** is a complete binary tree packed into an array. In a min-heap every parent is less than or equal to its children, so the smallest element is always at the root. Peeking at the root is `O(1)`; inserting or removing the root is `O(log n)`. A max-heap is the mirror image.

A heap is also called a **priority queue**: whoever has the highest priority leaves first. It powers Top-K problems, priority-based task scheduling and Dijkstra's algorithm. JavaScript has no built-in heap, so the Advanced section has a hand-written one.

A **graph** is a set of vertices `V` and edges `E`. Edges can be directed or not, weighted or not. Social networks, road maps and package dependencies are all graphs.

Two ways to store one:

- **Adjacency list:** each vertex keeps a list of its neighbors, `O(V + E)` memory. Good for sparse graphs, which is most real graphs. In TypeScript I usually reach for `Map<string, string[]>`.
- **Adjacency matrix:** a `V × V` table, `O(V²)` memory, but checking whether two vertices are connected is `O(1)`. Good for small, dense graphs.

## Complexity cheat sheet (average case)

| Structure | Access | Search | Insert | Delete |
| --- | --- | --- | --- | --- |
| Array | `O(1)` | `O(n)` | `O(n)` | `O(n)` |
| Linked list | `O(n)` | `O(n)` | `O(1)`\* | `O(1)`\* |
| Stack / Queue | `O(n)` | `O(n)` | `O(1)` | `O(1)` |
| Hash table | — | `O(1)` | `O(1)` | `O(1)` |
| Balanced BST | `O(log n)` | `O(log n)` | `O(log n)` | `O(log n)` |
| Min / Max heap | `O(1)` (root) | `O(n)` | `O(log n)` | `O(log n)` |

\* At the head, or when you already hold a pointer to the previous node.

## Searching: linear and binary

**Linear search** checks every element, `O(n)`, and works on any array. `Array.prototype.includes` and `indexOf` do exactly that.

**Binary search** needs a **sorted** array. Compare with the middle element, then discard the half that cannot contain the target. A million-element array takes at most 20 comparisons.

```ts
function binarySearch(arr: number[], target: number): number {
  let left = 0;
  let right = arr.length - 1;
  while (left <= right) {
    // written this way instead of (left + right) / 2 to avoid overflow in other languages
    const mid = left + Math.floor((right - left) / 2);
    if (arr[mid] === target) return mid;
    if (arr[mid] < target) left = mid + 1; // drop the left half
    else right = mid - 1; // drop the right half
  }
  return -1;
}

binarySearch([2, 5, 8, 12, 16, 23, 38], 23); // 5
```

My most common binary search bug is the boundary: `<` or `<=`, `mid + 1` or `mid`. Once it is written, test it right away with an empty array, a single element, and targets at both ends.

## Sorting

| Algorithm | Average | Worst | Extra memory | Stable |
| --- | --- | --- | --- | --- |
| Bubble sort | `O(n²)` | `O(n²)` | `O(1)` | Yes |
| Insertion sort | `O(n²)` | `O(n²)` | `O(1)` | Yes |
| Merge sort | `O(n log n)` | `O(n log n)` | `O(n)` | Yes |
| Quick sort | `O(n log n)` | `O(n²)` | `O(log n)` | No |

**Stable** means equal elements keep their original order. It matters when you sort more than once: sort by name, then by department, and names stay in order within each department.

Bubble sort and insertion sort are easy to write but only suit tiny or nearly sorted arrays (insertion sort is close to `O(n)` on those). For large data, use the `O(n log n)` group.

Merge sort is a neat divide-and-conquer example: split in half, sort each half, merge.

```ts
function mergeSort(arr: number[]): number[] {
  if (arr.length <= 1) return arr; // base case
  const mid = arr.length >> 1;
  const left = mergeSort(arr.slice(0, mid));
  const right = mergeSort(arr.slice(mid));
  const out: number[] = [];
  let i = 0;
  let j = 0;
  while (i < left.length && j < right.length) {
    // <= keeps the sort stable
    out.push(left[i] <= right[j] ? left[i++] : right[j++]);
  }
  return out.concat(left.slice(i), right.slice(j));
}

mergeSort([38, 27, 43, 3, 9, 82, 10]); // [3, 9, 10, 27, 38, 43, 82]
```

In real code, just use `Array.prototype.sort`. It has been stable since ES2019. There is one old trap I still see in code review, though:

```ts
[10, 9, 1, 100].sort(); // [1, 10, 100, 9]  compared as strings!
[10, 9, 1, 100].sort((a, b) => a - b); // [1, 9, 10, 100]
```

Without a compare function, `sort` converts everything to strings and compares them alphabetically. For numbers, always pass `(a, b) => a - b`.

## Recursion, BFS and DFS

**Recursion** is a function calling itself on a smaller problem. A correct recursive function always has two parts: a **base case** and a **recursive step** that moves toward it. Forget the base case and you get `RangeError: Maximum call stack size exceeded`.

**BFS (breadth-first search)** uses a queue. It visits vertices 1 step from the start, then 2 steps, then 3. Because it moves layer by layer, the first time it reaches the goal is the shortest path in an unweighted graph.

```ts
function shortestPath(graph: Map<string, string[]>, start: string, goal: string): number {
  const dist = new Map<string, number>([[start, 0]]);
  const queue: string[] = [start];
  let head = 0; // index instead of shift() so dequeue is O(1)
  while (head < queue.length) {
    const node = queue[head++];
    if (node === goal) return dist.get(node)!;
    for (const next of graph.get(node) ?? []) {
      if (!dist.has(next)) {
        // dist stores the distance and doubles as the visited set
        dist.set(next, dist.get(node)! + 1);
        queue.push(next);
      }
    }
  }
  return -1; // unreachable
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

**DFS (depth-first search)** uses a stack or recursion and follows one branch all the way before backtracking. It fits cycle detection, connected components, topological sort (e.g. the build order of packages that depend on each other) and maze solving.

Both are `O(V + E)`: every vertex and every edge is examined once.

## 5 problem-solving patterns

Memorizing individual solutions fades fast. I find it sticks better once I can tell which pattern a problem belongs to.

### Two pointers

Two indexes move from both ends (or in the same direction) over a sorted array. Finding a pair that sums to `target` drops from `O(n²)` to `O(n)`:

```ts
function pairWithSum(sorted: number[], target: number): [number, number] | null {
  let i = 0;
  let j = sorted.length - 1;
  while (i < j) {
    const sum = sorted[i] + sorted[j];
    if (sum === target) return [i, j];
    if (sum < target) i++; // need a bigger sum, move the left pointer
    else j--; // need a smaller sum, move the right pointer
  }
  return null;
}

pairWithSum([1, 3, 4, 6, 9, 11], 13); // [2, 4] because 4 + 9 = 13
```

### Sliding window

Keep a contiguous range and slide its edges instead of recomputing from scratch. For example, the longest substring without repeating characters:

```ts
function longestUniqueSubstring(s: string): number {
  const lastSeen = new Map<string, number>(); // char -> latest position
  let left = 0;
  let best = 0;
  for (let right = 0; right < s.length; right++) {
    const prev = lastSeen.get(s[right]);
    // if the char is already inside the window, move the left edge past it
    if (prev !== undefined && prev >= left) left = prev + 1;
    lastSeen.set(s[right], right);
    best = Math.max(best, right - left + 1);
  }
  return best;
}

longestUniqueSubstring("abcabcbb"); // 3 ("abc")
```

### Divide and conquer

Split a big problem into independent subproblems, solve them recursively, then combine the results. Merge sort, quick sort and binary search above all follow this pattern.

### Greedy

At each step take the best-looking option and never look back. Fast, short code, but only correct when the problem allows it. Example: fit as many meetings as possible into one room by always picking the meeting that **ends earliest** and still fits.

```ts
function maxMeetings(meetings: [number, number][]): number {
  const sorted = [...meetings].sort((a, b) => a[1] - b[1]); // by end time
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

Pick by "starts earliest" or "shortest" instead and some inputs give the wrong answer. A greedy solution always needs a reason why the local choice cannot spoil the final result.

### Dynamic programming

Use it when a problem has **overlapping subproblems**. Naive recursive Fibonacci computes `fib(3)` hundreds of times, which makes it `O(2ⁿ)`. Store the results and each value is computed once:

```ts
// Memoization: recursion with a cache (top-down)
function fib(n: number, memo = new Map<number, number>()): number {
  if (n < 2) return n;
  if (memo.has(n)) return memo.get(n)!;
  const value = fib(n - 1, memo) + fib(n - 2, memo);
  memo.set(n, value);
  return value;
}

// Tabulation: build up from small cases (bottom-up), keeping only the last two values
function fibTable(n: number): number {
  if (n < 2) return n;
  let prev = 0;
  let curr = 1;
  for (let i = 2; i <= n; i++) [prev, curr] = [curr, prev + curr];
  return curr;
}

fib(50); // 12586269025, instant
```

The naive recursive version with `n = 50` does not finish in any reasonable time.

## Quick picker: from problem signal to tool

| When you see | Reach for | Target complexity |
| --- | --- | --- |
| Fast lookup, counting, duplicate checks | `Map` / `Set` | `O(1)` per operation |
| Sorted array, find a value or a pair | Binary search, two pointers | `O(log n)` / `O(n)` |
| Contiguous subarray or substring | Sliding window, prefix sum | `O(n)` |
| Top-K largest or smallest | Heap | `O(n log k)` |
| Shortest path, unweighted graph | BFS | `O(V + E)` |
| Try every option, repeated subproblems | Dynamic programming | Polynomial, e.g. `O(n × W)` |
| Nested brackets, undo, "next greater element" | Stack | `O(n)` |

:::advanced
### A hand-written min-heap in TypeScript

A heap lives in an array: the node at index `i` has children at `2i + 1` and `2i + 2`, and its parent at `(i - 1) >> 1`. Inserting pushes the new item up (sift up). Removing the root moves the last item to the root and pushes it down (sift down).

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
      if (a[parent] <= a[i]) break; // parent already smaller, stop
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
        if (smallest === i) break; // in place
        [a[smallest], a[i]] = [a[i], a[smallest]];
        i = smallest;
      }
    }
    return top;
  }
}

// Top-K largest: keep a min-heap of exactly k items
function topK(nums: number[], k: number): number[] {
  const heap = new MinHeap();
  for (const n of nums) {
    heap.push(n);
    if (heap.size > k) heap.pop(); // drop the smallest of the k + 1
  }
  const out: number[] = [];
  while (heap.size > 0) out.push(heap.pop()!);
  return out.reverse();
}

topK([5, 1, 9, 3, 7, 9, 2], 3); // [9, 9, 7]
```

The slightly backwards trick: to find the k **largest** numbers, use a **min**-heap. Its root is the smallest number in the current top, and anything bigger kicks it out. Each operation is `O(log k)`, so `O(n log k)` overall, which beats sorting the whole array in `O(n log n)` when `k` is small.

### Estimating complexity from the limit on `n`

For problems with a time limit of about 1–2 seconds, I use this rough table to know what complexity to aim for before writing code:

| Max `n` | Acceptable complexity |
| --- | --- |
| ≤ 20 | `O(2ⁿ)`, try every subset |
| ≤ 500 | `O(n³)` |
| ≤ 5,000 | `O(n²)` |
| ≤ 1,000,000 | `O(n log n)` or `O(n)` |
| Larger | `O(log n)` or `O(1)`, usually a math formula |

The idea: a machine does somewhere between tens and hundreds of millions of simple operations per second. Plug `n` in and check whether you cross that line.

### Quick sort and V8's sort

Quick sort hits its `O(n²)` worst case when the pivot is always the smallest or largest element, for example picking the first element on an already sorted array. The usual fix is a random pivot or the median of three.

V8 (Chrome, Node) does not use quick sort for `Array.prototype.sort`. Since 2018 it uses **TimSort**, a hybrid of merge sort and insertion sort that is stable and very fast on real data, which often already contains sorted runs.

### Deep recursion in JavaScript

The JavaScript call stack is limited, usually somewhere from a few thousand to a few tens of thousands of calls depending on the engine and frame size. A recursive DFS over a hundred-thousand-vertex graph shaped like a long chain can overflow it. Switch to a DFS with an explicit stack (an array and a `while` loop). Don't count on tail call optimization: only Safari does it, V8 does not.
:::

## How I practice

I started over by implementing a stack, a queue, binary search and a heap in TypeScript without looking anything up. Getting the boundaries wrong a few times taught me the most.

When solving a problem I follow four steps:

1. Read the limit on `n` first to know which complexity I need.
2. Write the brute-force solution first and get it correct.
3. Find the Big-O bottleneck and swap in a better data structure or pattern.
4. Test the edge cases: empty array, single element, duplicates, negative numbers, very large numbers.

Step 2 sounds redundant but it helps me a lot. With a correct version in hand, the optimized one has something to compare against.
