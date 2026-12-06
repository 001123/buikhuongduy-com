---
title: "Data Structures in TypeScript: Building Them From Arrays to Tries"
seoTitle: "Data Structures in TypeScript: Implementations and Use Cases"
description: "A deeper look at data structures in TypeScript: arrays inside V8, an LRU cache, monotonic stacks, a ring-buffer deque, a hand-rolled hash table, BSTs, a priority queue with Dijkstra, topological sort, Union-Find and tries. With a complexity table and a guide to picking a structure by the question you ask your data."
pubDate: 2026-12-06T12:00:00+07:00
category: dsa
tags: [dsa, data-structures, typescript, javascript, algorithms]
---

:::tldr
- V8 gives every JavaScript array an "elements kind". A **packed** array of one type (say, all small integers) is the fastest path. Creating holes (`new Array(n)`, assigning `arr[1000]`) makes it **holey**, and there is no way back.
- `Map` keeps insertion order, so an LRU cache is just `delete` then `set` again. In other languages, an LRU is a doubly linked list paired with a hash table.
- A **monotonic stack** solves "next greater element" in `O(n)`. A **deque** built on a ring buffer gives `O(1)` push and pop at both ends, replacing `shift()`, which is `O(n)`.
- A hand-rolled hash table: hash function, buckets, a **load factor** of 0.75 and resizing. Use `Map` over plain objects when keys come from user input.
- A plain BST degrades into a list when you insert sorted data. JavaScript has no TreeMap, so for moderate sizes I use a sorted array with binary search.
- A generic **priority queue** runs Dijkstra. **Topological sort** (Kahn) gives a build order. **Union-Find** merges groups in near `O(1)`. A **trie** handles prefix lookups (autocomplete, routers).
:::

My earlier post, [DSA Fundamentals](/en/blog/dsa-fundamentals/), covered Big-O, the core data structures and five problem-solving patterns. That post answers "what is this". This one goes further: **implementing** each structure in TypeScript, looking at what the JavaScript engine actually does underneath, and where each structure shows up in code I write every day.

Every snippet was run on Node 22. If Big-O is new to you, reading the other post first will help. For Bloom filters and a few performance details, switch to **Advanced**.

## Arrays: V8 quietly classifies yours

On paper, an array is a row of adjacent slots and `arr[i]` is `O(1)`. JavaScript arrays are far more flexible: mixed numbers and strings, holes, any length. To stay fast anyway, V8 tags each array with an **elements kind** and picks a storage strategy from it.

I checked with `%DebugPrint` (needs the `--allow-natives-syntax` flag):

```js
// run: node --allow-natives-syntax kinds.js
const a = [1, 2, 3];          // PACKED_SMI_ELEMENTS  (small integers, no holes)
a.push(4.5);                  // PACKED_DOUBLE_ELEMENTS
a.push("x");                  // PACKED_ELEMENTS      (anything)

const b = [1, 2, 3];
b[10] = 4;                    // HOLEY_SMI_ELEMENTS   (slots 3..9 are empty)

const c = new Array(3).fill(0); // HOLEY_SMI_ELEMENTS, still holey after fill
const d = Array.from({ length: 3 }, () => 0); // PACKED_SMI_ELEMENTS

const e = [];
e[100000] = 1;                // DICTIONARY_ELEMENTS  (now a hash table)
```

Two takeaways:

1. Transitions only go **one way**: SMI to DOUBLE to ELEMENTS, PACKED to HOLEY. Once an array is holey, `fill` or assigning every slot will not make it packed again. Holey arrays have to check the prototype chain when they read an empty slot, so they are a bit slower.
2. Assigning an index far past the end turns the array into a **dictionary**, a hash table in disguise. At that point `arr[i]` is no longer simple address math.

The gap between packed and holey is usually small, so do not optimize early. Good habits cost nothing though: build arrays with `Array.from` or by pushing, avoid holes, do not mix types. For large numeric data (pixels, coordinates, matrices), use a **typed array** like `Float64Array` or `Int32Array`: truly contiguous memory, exactly 8 or 4 bytes per element.

## Linked lists: the backbone of an LRU cache

A linked list rarely stands alone in JavaScript code. It tends to be the backbone of something else. The best known example is an **LRU cache** (Least Recently Used): a bounded cache that evicts whatever has gone unused the longest.

The requirement is `O(1)` for both `get` and `set`. The classic design:

- A **hash table** to find a node by key in `O(1)`.
- A **doubly linked list** ordering nodes by last use. When a node is used, unlink it and move it to the front, also `O(1)` thanks to the `prev` and `next` pointers. To evict, cut the tail.

JavaScript has a shortcut. The spec requires `Map` to iterate in **insertion order**, and V8 implements `Map` as an ordered hash table. Deleting and re-inserting a key moves it to the end. The first key in the `Map` is the least recently used one:

```ts
class LRUCache<K, V> {
  private map = new Map<K, V>();

  constructor(private capacity: number) {}

  get(key: K): V | undefined {
    if (!this.map.has(key)) return undefined;
    const value = this.map.get(key)!;
    this.map.delete(key); // delete and re-insert = move to the end, "most recently used"
    this.map.set(key, value);
    return value;
  }

  set(key: K, value: V): void {
    this.map.delete(key);
    this.map.set(key, value);
    if (this.map.size > this.capacity) {
      // the first key in the Map is the least recently used one
      const oldest = this.map.keys().next().value as K;
      this.map.delete(oldest);
    }
  }
}

const cache = new LRUCache<string, number>(2);
cache.set("a", 1);
cache.set("b", 2);
cache.get("a"); // "a" becomes the most recently used
cache.set("c", 3); // full, evicts "b"
```

This version is enough for most cases. The doubly linked list version is in the Advanced section, because interviews love it and because it makes clear why each operation is `O(1)`.

Linked lists also live inside React. Every **Fiber** has three pointers: `child`, `sibling` and `return` (back to the parent). React walks the component tree by following these pointers in a loop instead of recursing, so it can stop halfway and pick up later. That is the foundation of concurrent rendering.

## Stacks: the monotonic stack for "next greater"

The basic stack (undo, bracket matching) was covered in the fundamentals post. Here I want to show a variant that comes up a lot: the **monotonic stack**, a stack whose values are always increasing or always decreasing.

The problem: for each element, find the first element to its right that is larger. Two nested loops give `O(n²)`. A monotonic stack does it in one pass:

```ts
function nextGreater(nums: number[]): number[] {
  const result = Array.from({ length: nums.length }, () => -1);
  const stack: number[] = []; // indices, values decreasing from bottom to top

  for (let i = 0; i < nums.length; i++) {
    // nums[i] is the answer for every smaller element waiting on the stack
    while (stack.length > 0 && nums[stack[stack.length - 1]] < nums[i]) {
      result[stack.pop()!] = nums[i];
    }
    stack.push(i);
  }
  return result; // whatever is left on the stack has no greater element, keeps -1
}

nextGreater([2, 1, 2, 4, 3]); // [4, 2, 4, -1, -1]
```

It looks like a `while` inside a `for`, but each index is pushed once and popped at most once. `O(n)` in total.

Signs a problem wants a monotonic stack: "nearest greater/smaller element to the left/right", "how many days until a warmer temperature", "largest rectangle in a histogram".

## Queues and deques: keep `shift()` out of your loops

I measured on Node 22 with 100,000 elements:

| How you take from the front | Time |
| --- | --- |
| Repeated `arr.shift()` | ~780 ms |
| Repeated `arr.unshift(x)` | ~790 ms |
| Keep a `head` index and increment it | ~5 ms |

`shift` and `unshift` move the whole array on every call, so the loop becomes `O(n²)`. For a simple queue, a `head` variable is enough. When you need to add and remove at **both ends**, use a **deque** built on a ring buffer: indices wrap around the array with `%`, and the buffer doubles when full.

```ts
class Deque<T> {
  private buf: (T | undefined)[];
  private head = 0; // index of the first element
  private count = 0;

  constructor(capacity = 16) {
    this.buf = new Array(capacity);
  }

  get size() {
    return this.count;
  }

  private grow() {
    const old = this.buf;
    this.buf = new Array(old.length * 2);
    // copy in order, moving the first element to index 0
    for (let i = 0; i < this.count; i++) this.buf[i] = old[(this.head + i) % old.length];
    this.head = 0;
  }

  pushBack(x: T) {
    if (this.count === this.buf.length) this.grow();
    this.buf[(this.head + this.count) % this.buf.length] = x;
    this.count++;
  }

  pushFront(x: T) {
    if (this.count === this.buf.length) this.grow();
    this.head = (this.head - 1 + this.buf.length) % this.buf.length; // step head back, wrap to the end if negative
    this.buf[this.head] = x;
    this.count++;
  }

  popFront(): T | undefined {
    if (this.count === 0) return undefined;
    const x = this.buf[this.head];
    this.buf[this.head] = undefined; // drop the reference so GC can reclaim it
    this.head = (this.head + 1) % this.buf.length;
    this.count--;
    return x;
  }

  popBack(): T | undefined {
    if (this.count === 0) return undefined;
    const i = (this.head + this.count - 1) % this.buf.length;
    const x = this.buf[i];
    this.buf[i] = undefined;
    this.count--;
    return x;
  }

  peekFront(): T | undefined {
    return this.count ? this.buf[this.head] : undefined;
  }

  peekBack(): T | undefined {
    return this.count ? this.buf[(this.head + this.count - 1) % this.buf.length] : undefined;
  }
}
```

A problem that needs exactly a deque: **the maximum of every sliding window of size `k`**. The deque holds indices with decreasing values. A new element kicks out every smaller element at the back (they can never be the max again). The front element is dropped once it slides out of the window.

```ts
function maxSlidingWindow(nums: number[], k: number): number[] {
  const dq = new Deque<number>(); // indices, values decreasing front to back
  const out: number[] = [];
  for (let i = 0; i < nums.length; i++) {
    while (dq.size > 0 && nums[dq.peekBack()!] <= nums[i]) dq.popBack();
    dq.pushBack(i);
    if (dq.peekFront()! <= i - k) dq.popFront(); // the front has left the window
    if (i >= k - 1) out.push(nums[dq.peekFront()!]);
  }
  return out;
}

maxSlidingWindow([1, 3, -1, -3, 5, 3, 6, 7], 3); // [3, 3, 5, 5, 6, 7]
```

Each index enters and leaves the deque at most once, so the whole thing is `O(n)`. A heap would cost `O(n log k)`.

## Hash tables: build one to understand `Map`

Writing a small hash table helped me see why `Map` is fast, and when it can get slow. This one uses **chaining**: each bucket is a small array of colliding key–value pairs.

```ts
class HashTable<V> {
  private buckets: [string, V][][] = Array.from({ length: 8 }, () => []);
  private count = 0;

  // FNV-1a: a simple string hash with a fairly even spread
  private hash(key: string): number {
    let h = 2166136261;
    for (let i = 0; i < key.length; i++) {
      h ^= key.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0) % this.buckets.length;
  }

  get(key: string): V | undefined {
    for (const [k, v] of this.buckets[this.hash(key)]) if (k === key) return v;
    return undefined;
  }

  set(key: string, value: V): void {
    const bucket = this.buckets[this.hash(key)];
    for (const entry of bucket) {
      if (entry[0] === key) {
        entry[1] = value; // key exists, just update the value
        return;
      }
    }
    bucket.push([key, value]);
    this.count++;
    // double the bucket count once the load factor passes 0.75
    if (this.count / this.buckets.length > 0.75) this.resize();
  }

  delete(key: string): boolean {
    const bucket = this.buckets[this.hash(key)];
    const i = bucket.findIndex(([k]) => k === key);
    if (i === -1) return false;
    bucket.splice(i, 1);
    this.count--;
    return true;
  }

  private resize(): void {
    const old = this.buckets;
    this.buckets = Array.from({ length: old.length * 2 }, () => []);
    this.count = 0;
    // a new bucket count changes every index, so rehash everything
    for (const bucket of old) for (const [k, v] of bucket) this.set(k, v);
  }
}
```

The **load factor** is the number of entries divided by the number of buckets. The higher it gets, the longer the buckets and the slower the lookups. Keeping it under about 0.75 and doubling past that is what Java's `HashMap` does by default. A resize costs `O(n)`, but spread across all the `set` calls it is still amortized `O(1)`, just like `push` on a dynamic array.

Inserting 100 keys into this version grew it from 8 buckets to 256 after 5 resizes.

### When to use an object, when to use `Map`

Objects work as dictionaries too, but they have traps I have stepped in:

```ts
const counts: Record<string, number> = {};
"constructor" in counts; // true, inherited from Object.prototype

const o: Record<string, string> = {};
o[1 as unknown as string] = "one";
o["1"] = "uno";
Object.keys(o); // ["1"], numeric keys are coerced to strings

Object.keys({ b: 1, 2: 1, a: 1, 1: 1 }); // ["1", "2", "b", "a"], integer-like keys always come first
```

My rule: objects for data with a **fixed shape** (a user has an `id` and a `name`). `Map` for dictionaries with **constant inserts and deletes** or **keys from user input** (tag names, search terms), because there is no prototype to collide with, keys keep their type, `size` is built in, and iteration follows insertion order. If you must use an object as a dictionary, create it with `Object.create(null)`.

To attach extra data to an object without keeping it alive forever (say, caching computed results per DOM node), use a `WeakMap`. When the object is garbage collected, the entry goes with it.

## Binary search trees: deletion is the hard part

Search and insert in a BST are straightforward: smaller goes left, larger goes right. Deletion has three cases:

1. Leaf node: just remove it.
2. Node with one child: lift the child into its place.
3. Node with two children: replace it with its **in-order successor** (the smallest key in the right subtree), then delete that successor from the right subtree.

```ts
class TreeNode {
  left: TreeNode | null = null;
  right: TreeNode | null = null;
  constructor(public key: number) {}
}

function insert(root: TreeNode | null, key: number): TreeNode {
  if (!root) return new TreeNode(key);
  if (key < root.key) root.left = insert(root.left, key);
  else if (key > root.key) root.right = insert(root.right, key);
  return root; // duplicate keys are ignored
}

function remove(root: TreeNode | null, key: number): TreeNode | null {
  if (!root) return null;
  if (key < root.key) root.left = remove(root.left, key);
  else if (key > root.key) root.right = remove(root.right, key);
  else {
    // 0 or 1 child: lift the child (possibly null) into place
    if (!root.left) return root.right;
    if (!root.right) return root.left;
    // 2 children: take the smallest node of the right subtree
    let successor = root.right;
    while (successor.left) successor = successor.left;
    root.key = successor.key;
    root.right = remove(root.right, successor.key);
  }
  return root;
}
```

With the tree `50, 30, 70, 20, 40, 60, 80` from the previous post, deleting 50 makes 60 the new root, and an in-order walk still comes out sorted.

What about inserting `1, 2, 3, ..., 1000` in order? I measured the height: **1000**. The tree collapses into a straight line, every operation drops to `O(n)`, and the recursive functions above risk a stack overflow. Self-balancing trees (AVL, Red-Black) rotate nodes after each insert to keep the height at `O(log n)`. Java has `TreeMap`, C++ has `std::map`, and JavaScript has **nothing** like it built in.

So what do I do in practice? For a few thousand to a few tens of thousands of elements, a **sorted array** plus binary search is usually enough:

```ts
// first index with a[i] >= x (like Python's bisect_left)
function lowerBound(a: number[], x: number): number {
  let lo = 0;
  let hi = a.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (a[mid] < x) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

const sorted = [10, 20, 30, 40];
sorted.splice(lowerBound(sorted, 25), 0, 25); // [10, 20, 25, 30, 40]
```

Search is `O(log n)`, insert is `O(n)` because elements shift. That sounds worse than a balanced BST, but shifting a contiguous block of memory is very fast, and the code is much shorter than a hand-written Red-Black tree. Only when you reach millions of elements with constant inserts is it worth finding a balanced-tree library.

A BST relative you use every day without seeing it: the **B-tree**. Each node holds many keys and many children, so the tree is very shallow, which suits reading one disk page at a time. The default index in PostgreSQL and in MySQL (InnoDB) is a B-tree.

## Heaps: a generic priority queue and Dijkstra

The fundamentals post had a min-heap of plain numbers. In real code I need a heap of objects where I decide who goes first. The trick is to pass in a comparison function:

```ts
class PriorityQueue<T> {
  private heap: T[] = [];

  // less(a, b) === true means a should come out before b
  constructor(private less: (a: T, b: T) => boolean) {}

  get size() {
    return this.heap.length;
  }

  push(item: T): void {
    const h = this.heap;
    h.push(item);
    let i = h.length - 1;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (!this.less(h[i], h[parent])) break;
      [h[i], h[parent]] = [h[parent], h[i]];
      i = parent;
    }
  }

  pop(): T | undefined {
    const h = this.heap;
    if (h.length === 0) return undefined;
    const top = h[0];
    const last = h.pop()!;
    if (h.length > 0) {
      h[0] = last;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1;
        const r = l + 1;
        let best = i;
        if (l < h.length && this.less(h[l], h[best])) best = l;
        if (r < h.length && this.less(h[r], h[best])) best = r;
        if (best === i) break;
        [h[i], h[best]] = [h[best], h[i]];
        i = best;
      }
    }
    return top;
  }
}
```

With that in hand, **Dijkstra** (shortest paths on a graph with non-negative weights) is short. The idea: always expand the vertex with the smallest known distance, and the heap answers "which one is smallest" in `O(log n)`.

```ts
type Graph = Map<string, [to: string, weight: number][]>;

function dijkstra(graph: Graph, source: string): Map<string, number> {
  const dist = new Map<string, number>([[source, 0]]);
  const pq = new PriorityQueue<[node: string, d: number]>((a, b) => a[1] < b[1]);
  pq.push([source, 0]);

  while (pq.size > 0) {
    const [node, d] = pq.pop()!;
    // stale entry: a shorter path to this node was already found
    if (d > (dist.get(node) ?? Infinity)) continue;
    for (const [next, w] of graph.get(node) ?? []) {
      const nd = d + w;
      if (nd < (dist.get(next) ?? Infinity)) {
        dist.set(next, nd);
        pq.push([next, nd]);
      }
    }
  }
  return dist;
}

const roads: Graph = new Map([
  ["A", [["B", 4], ["C", 1]]],
  ["C", [["B", 2], ["D", 5]]],
  ["B", [["D", 1]]],
]);
dijkstra(roads, "A"); // A: 0, C: 1, B: 3 (via C), D: 4 (via C then B)
```

A binary heap has no cheap "decrease this vertex's distance" operation, so I push a new entry and skip stale ones when they pop. Simple and fast enough: `O((V + E) log V)`.

## Graphs: topological sort and Union-Find

BFS and DFS were in the previous post. These are the two graph tools I find most useful outside of exercises.

### Topological sort: what to build first

A monorepo has `app` depending on `ui` and `api`, and both depend on `utils`. What order do you build them in? That is a **topological sort** on a directed acyclic graph (DAG). Kahn's algorithm: count each package's unfinished dependencies (its **in-degree**), and queue any package that reaches 0.

```ts
function topoSort(deps: Record<string, string[]>): string[] {
  const indegree = new Map<string, number>(); // unbuilt dependencies left
  const users = new Map<string, string[]>(); // package -> packages that need it

  for (const [pkg, list] of Object.entries(deps)) {
    indegree.set(pkg, indegree.get(pkg) ?? 0);
    for (const d of list) {
      indegree.set(d, indegree.get(d) ?? 0);
      indegree.set(pkg, indegree.get(pkg)! + 1);
      users.set(d, [...(users.get(d) ?? []), pkg]);
    }
  }

  const queue = [...indegree].filter(([, n]) => n === 0).map(([p]) => p);
  const order: string[] = [];
  for (let head = 0; head < queue.length; head++) {
    const pkg = queue[head];
    order.push(pkg);
    for (const u of users.get(pkg) ?? []) {
      indegree.set(u, indegree.get(u)! - 1);
      if (indegree.get(u) === 0) queue.push(u); // all its dependencies are done
    }
  }

  // anything missing from order sits on a dependency cycle
  if (order.length !== indegree.size) throw new Error("dependency cycle");
  return order;
}

topoSort({ app: ["ui", "api"], ui: ["utils"], api: ["utils"], utils: [] });
// ["utils", "ui", "api", "app"]
```

The final check is my favorite part: cycle detection almost for free. Monorepo task runners, bundlers ordering modules, and spreadsheets recalculating cells all need exactly this.

### Union-Find: grouping in near `O(1)`

**Union-Find** (Disjoint Set Union) answers two questions: "are a and b in the same group" and "merge a's group with b's group". Each group is a tree, and the root represents the whole group.

```ts
class UnionFind {
  private parent: number[];
  private rank: number[];

  constructor(n: number) {
    this.parent = Array.from({ length: n }, (_, i) => i); // every element starts in its own group
    this.rank = Array.from({ length: n }, () => 0);
  }

  find(x: number): number {
    while (this.parent[x] !== x) {
      this.parent[x] = this.parent[this.parent[x]]; // path halving: point at the grandparent
      x = this.parent[x];
    }
    return x;
  }

  union(a: number, b: number): boolean {
    let ra = this.find(a);
    let rb = this.find(b);
    if (ra === rb) return false; // already in the same group
    if (this.rank[ra] < this.rank[rb]) [ra, rb] = [rb, ra];
    this.parent[rb] = ra; // attach the shorter tree under the taller one
    if (this.rank[ra] === this.rank[rb]) this.rank[ra]++;
    return true;
  }
}

const uf = new UnionFind(5);
uf.union(0, 1); // true
uf.union(1, 2); // true
uf.union(0, 2); // false, 0 and 2 are already connected, this edge closes a cycle
```

**Path compression** and **union by rank** together bring each operation down to `O(α(n))`, where α is the inverse Ackermann function. For any `n` you will meet in practice, α(n) is at most 4, so treat it as constant.

`union` returns `false` when both ends are already in one group, meaning the edge would close a cycle. That is the heart of Kruskal's minimum spanning tree algorithm. Outside of exercises, it fits jobs like merging duplicate accounts (same email or phone number) and counting connected regions on a grid.

## Tries: lookups by prefix

A **trie** (prefix tree) stores strings one character per level. Words with a common prefix share the path from the root. Looking up a word or a prefix costs `O(L)`, where `L` is the string length, no matter how many words are in the trie.

```
          (root)
            r
         /     \
        e*      u
      / | \    / \
     a  d  m  s   b
     c  u  i  t*  y*
     t* x* x*
```

A `*` marks a node that ends a word. This one holds `re`, `react`, `redux`, `remix`, `rust`, `ruby`.

```ts
class TrieNode {
  children = new Map<string, TrieNode>();
  isWord = false;
}

class Trie {
  private root = new TrieNode();

  insert(word: string): void {
    let node = this.root;
    for (const ch of word) {
      let next = node.children.get(ch);
      if (!next) {
        next = new TrieNode();
        node.children.set(ch, next);
      }
      node = next;
    }
    node.isWord = true;
  }

  private find(prefix: string): TrieNode | null {
    let node = this.root;
    for (const ch of prefix) {
      const next = node.children.get(ch);
      if (!next) return null;
      node = next;
    }
    return node;
  }

  has(word: string): boolean {
    return this.find(word)?.isWord ?? false;
  }

  // suggest up to `limit` words starting with prefix (DFS from the prefix node)
  suggest(prefix: string, limit = 5): string[] {
    const start = this.find(prefix);
    const out: string[] = [];
    const walk = (node: TrieNode, path: string) => {
      if (out.length >= limit) return;
      if (node.isWord) out.push(path);
      for (const [ch, child] of node.children) walk(child, path + ch);
    };
    if (start) walk(start, prefix);
    return out;
  }
}

const trie = new Trie();
for (const w of ["react", "redux", "remix", "rust", "re", "ruby"]) trie.insert(w);
trie.has("rea"); // false, only a prefix
trie.suggest("re"); // ["re", "react", "redux", "remix"]
```

I use a `Map` for `children` so it accepts any character, including accented Vietnamese ones. If you only have `a–z`, a 26-slot array is faster and smaller.

A trie is a natural fit for the client-side suggestion cache in [designing an Autocomplete component](/en/blog/autocomplete-system-design/). HTTP routers are another place tries show up a lot: `find-my-way`, the router behind Fastify, uses a **radix tree**, a trie that collapses single-child chains into one node (`/api/users` becomes one node instead of ten).

## Complexity table for the structures in this post

| Structure | Main operation | Complexity |
| --- | --- | --- |
| Sorted array | Search / insert | `O(log n)` / `O(n)` |
| LRU cache (`Map`, or DLL + hash) | `get`, `set` | `O(1)` |
| Monotonic stack | Whole pass | `O(n)` total |
| Deque (ring buffer) | Push, pop at both ends | `O(1)` amortized |
| Hash table | Search, insert, delete | `O(1)` average, `O(n)` worst |
| Plain BST | Search, insert, delete | `O(log n)` average, `O(n)` when skewed |
| Balanced BST (AVL, Red-Black) | Search, insert, delete | `O(log n)` |
| Priority queue (heap) | `push`, `pop` / peek | `O(log n)` / `O(1)` |
| Dijkstra with a heap | Whole graph | `O((V + E) log V)` |
| Topological sort (Kahn) | Whole graph | `O(V + E)` |
| Union-Find | `find`, `union` | `O(α(n))`, effectively `O(1)` |
| Trie | Word lookup, prefix lookup | `O(L)`, `L` = string length |
| Bloom filter | Add, check | `O(k)`, `k` = number of hashes |

## Pick a structure by the question you ask your data

The previous post had a table keyed by problem signals. This time I pick by **the question you ask your data most often**:

| What you ask most | Use |
| --- | --- |
| "What is element `i`?" | Array |
| "Is this key here, and what is its value?" | `Map` / `Set` |
| "What has gone unused the longest?" | LRU (ordered `Map`) |
| "What is smallest / most urgent?" | Priority queue |
| "What is the smallest element ≥ x?" | Sorted array + `lowerBound`, or a balanced tree |
| "Take from both ends" | Deque |
| "Where is the nearest greater element?" | Monotonic stack |
| "Which words start with this string?" | Trie |
| "What goes first?" | Topological sort |
| "Are these two in the same group?" | Union-Find |
| "Have I definitely never seen this?" (one-sided errors are fine) | Bloom filter |

:::advanced
### An LRU cache with a doubly linked list

This is how Java's `LinkedHashMap` works, and how languages without an ordered `Map` do it. `head` is the most recently used node, `tail` the least.

```ts
interface DNode<K, V> {
  key: K;
  value: V;
  prev: DNode<K, V> | null;
  next: DNode<K, V> | null;
}

class LinkedLRU<K, V> {
  private map = new Map<K, DNode<K, V>>();
  private head: DNode<K, V> | null = null; // most recently used
  private tail: DNode<K, V> | null = null; // least recently used

  constructor(private capacity: number) {}

  // unlink a node: only its two neighbors' pointers change, O(1)
  private unlink(node: DNode<K, V>) {
    if (node.prev) node.prev.next = node.next;
    else this.head = node.next;
    if (node.next) node.next.prev = node.prev;
    else this.tail = node.prev;
    node.prev = node.next = null;
  }

  private pushFront(node: DNode<K, V>) {
    node.next = this.head;
    if (this.head) this.head.prev = node;
    this.head = node;
    if (!this.tail) this.tail = node;
  }

  get(key: K): V | undefined {
    const node = this.map.get(key);
    if (!node) return undefined;
    this.unlink(node);
    this.pushFront(node);
    return node.value;
  }

  set(key: K, value: V): void {
    const existing = this.map.get(key);
    if (existing) {
      existing.value = value;
      this.unlink(existing);
      this.pushFront(existing);
      return;
    }
    const node: DNode<K, V> = { key, value, prev: null, next: null };
    this.map.set(key, node);
    this.pushFront(node);
    if (this.map.size > this.capacity && this.tail) {
      const lru = this.tail; // cut the tail
      this.unlink(lru);
      this.map.delete(lru.key);
    }
  }
}
```

Each node keeps its `key` so that, when the tail is cut, you know which `Map` entry to delete. That is the detail people forget most often on a whiteboard.

### Bloom filters: "definitely not here" in very little memory

A **Bloom filter** is a bit array plus `k` hash functions. Adding an item sets `k` bits. Checking looks at all `k` bits. If any bit is off, the item was **definitely never added**. If all are on, it **might** have been added, because other items could have set those same bits.

```ts
// bit mixing for a more even hash spread (the final step of MurmurHash3)
function fmix(h: number): number {
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}

class BloomFilter {
  private bits: Uint8Array;

  constructor(private size: number, private hashes: number) {
    this.bits = new Uint8Array(Math.ceil(size / 8));
  }

  private positions(item: string): number[] {
    let h = 2166136261;
    for (let i = 0; i < item.length; i++) h = Math.imul(h ^ item.charCodeAt(i), 16777619);
    const h1 = fmix(h);
    const h2 = fmix(h ^ 0x9e3779b9) | 1;
    // double hashing: derive k positions from 2 hashes instead of writing k hash functions
    return Array.from({ length: this.hashes }, (_, i) => ((h1 + Math.imul(i, h2)) >>> 0) % this.size);
  }

  add(item: string): void {
    for (const p of this.positions(item)) this.bits[p >> 3] |= 1 << (p & 7);
  }

  mightHave(item: string): boolean {
    return this.positions(item).every((p) => (this.bits[p >> 3] & (1 << (p & 7))) !== 0);
  }
}

// 1000 items, 1% target false positive rate: m ≈ 9586 bits, k = 7
const seen = new BloomFilter(9586, 7);
```

For 1000 items at a 1% false positive rate, the formulas `m = -n·ln(p) / (ln 2)²` ≈ 9586 bits and `k = (m/n)·ln 2` ≈ 7 apply. The whole filter takes about **1.2 KB**. I checked 100,000 strings that were never added and measured a 1.1% false positive rate, right on the theory.

My first version used two simpler hash functions and measured 2.8%, almost three times higher. Lesson: hash quality feeds straight into that number, so measure instead of trusting the formula.

When to use one? When you need a fast "definitely not here" filter before an expensive operation: checking whether a username is taken before asking the database, or skipping disk reads for keys that do not exist (Cassandra and RocksDB do this). Bloom filters cannot delete. If you need that, look at counting Bloom filters or cuckoo filters.

### When to write your own and when to use a library

Outside interviews, I only hand-roll structures that are short and easy to check: an LRU on `Map`, a deque, Union-Find, a simple trie. For balanced trees or heaps in production, I pick a well-tested library, because edge-case bugs (empty heap, deleting the root, tree rotations) are very hard to spot by eye.
:::

## How I practice

I write every structure in this post twice: the first time with references open, the second a few days later with nothing. The second attempt always exposes a gap, usually at an edge: a deque filling up while `head` sits mid-buffer, deleting the root of a BST, a heap with exactly one element left.

Then I add a few `console.log` lines and compare against results worked out by hand, like the examples in this post. Cheaper than a full test suite, and it catches most bugs.

If you are just starting out, read [DSA Fundamentals](/en/blog/dsa-fundamentals/) first and come back. If you are preparing for interviews, the LRU cache, the monotonic stack and Union-Find are the three things in this post I think are most worth the time.

## References

- [Elements kinds in V8](https://v8.dev/blog/elements-kinds), V8 blog
- [V8 Deep Dives: Understanding Map Internals](https://itnext.io/v8-deep-dives-understanding-map-internals-45eb94a183df), Andrey Pechkurov
- [Deterministic hash tables](https://wiki.mozilla.org/User:Jorend/Deterministic_hash_tables), Jason Orendorff (Mozilla)
- [The how and why on React's usage of linked list in Fiber](https://medium.com/dailyjs/the-how-and-why-on-reacts-usage-of-linked-list-in-fiber-67f1014d0eb7), Max Koretskyi
- [find-my-way](https://www.npmjs.com/package/find-my-way), the radix tree router behind Fastify
