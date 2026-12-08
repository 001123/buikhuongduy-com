---
title: "What's new in TypeScript 7.1 RC, plus a look back at what TypeScript 7 changed"
seoTitle: "What's new in TypeScript 7.1 RC (and a TypeScript 7 recap)"
description: "A summary of TypeScript 7.1 RC: up to 2.2x faster than TS 7.0, a new API for tools, content mappers for Astro/Vue/Svelte/MDX, import attributes in ambient modules, source phase imports, target es2026, and a stricter check on distributive conditional types. Plus a recap of TypeScript 7: the compiler rewritten in Go, 8–12x faster builds, new defaults and removed options."
pubDate: 2026-12-08T22:30:00+07:00
category: typescript
tags: [typescript, release]
---

:::tldr
- **TypeScript 7.1 RC** shipped on December 4, 2026. The team expects the stable release "in the next two weeks", with only critical fixes until then. Try it: `npm install -D typescript@rc`.
- Recap of **TypeScript 7.0** (July 2026): the compiler was ported to **Go**, builds are roughly **8–12x** faster than TS 6, type-checking runs in parallel (`--checkers`, `--builders`), `strict` is on by default, and many old options are now hard errors.
- 7.1 is another **1.2–2.2x** faster than 7.0 and uses **27–49%** less memory on the codebases the team measured.
- 7.1 brings back an **API** for tools (`typescript/sync`, `typescript/async`...). That was the big gap in 7.0.
- **Content mappers**: a new plugin point so Astro, Vue, Svelte, MDX and friends can run on TS 7. Prototypes for now.
- Also: import attributes in ambient modules (`with { type: "css" }`), `import source`, `--target es2026`, new methods in `--lib esnext`, an experimental WebAssembly build.
- One change can surface new errors: stricter checks on **distributive type parameters** in conditional types.
:::

On December 4, 2026, the TypeScript team announced [TypeScript 7.1 RC](https://devblogs.microsoft.com/typescript/announcing-typescript-7-1-rc/). The post is long and full of PR links. I read through it, kept the parts that matter for day-to-day frontend and fullstack work, and ran a few of the examples against `typescript@7.1.1-rc`.

7.1 builds on 7.0, so the first part of this post recaps what [TypeScript 7.0](https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/) changed. If you are still on TS 5.x or 6.x, start there.

## TypeScript 7.0 recap: the compiler, rewritten in Go

TypeScript 7.0 shipped on July 8, 2026. The big change is under the hood: the compiler and language service were **ported to Go** as native code, replacing the old JavaScript implementation. You still install it with `npm install -D typescript` and run `npx tsc`.

### About 10x faster

The team says full builds are typically **8–12x** faster. Numbers from the 7.0 post:

| Codebase | TS 6 | TS 7 | Speedup |
|---|---|---|---|
| vscode | 125.7s | 10.6s | 11.9x |
| sentry | 139.8s | 15.7s | 8.9x |
| bluesky | 24.3s | 2.8s | 8.7x |
| playwright | 12.8s | 1.47s | 8.7x |
| tldraw | 11.2s | 1.46s | 7.7x |

Memory went down too, from 6% (sentry) to 26% (bluesky). In the editor, opening a file with an error in the VS Code codebase dropped from about 17.5 seconds to under 1.3 seconds.

Some numbers from real teams: Slack cut CI type-checking from about 7.5 minutes to 1.25 minutes. Canva's time to first error in the editor went from about 58 seconds to about 4.8 seconds.

### Parallel type-checking

TS 7 runs several type-checkers at once, **4** by default. Three flags control it:

```bash
# More parallel type-checkers (costs more memory)
tsc --checkers 8

# With project references: how many projects build at once
tsc --build --builders 4 --checkers 4   # up to 4 x 4 = 16 checkers

# Single thread, for debugging or constrained machines
tsc --singleThreaded
```

With `--checkers 8`, the vscode build takes 7.51s, about **16.7x** faster than TS 6. Results are deterministic for a fixed checker count. The post does warn that changing the count can, in rare cases, surface order-dependent results.

`--watch` was rebuilt as well, on a Go port of Parcel's file watcher. The earlier Go polling approach was too expensive.

### New defaults and removed options

TS 7.0 aims to match TS 6.0 type-checking behavior. Anything TS 6.0 deprecated is a **hard error** in 7.0. The default changes you will notice first:

- `strict` defaults to `true`.
- `module` defaults to `esnext`. `target` defaults to the newest stable ECMAScript version (the one just before `esnext`).
- `types` defaults to `[]`. If you rely on Node or Jest globals, list them: `"types": ["node", "jest"]`. Use `["*"]` for the old behavior.
- `rootDir` defaults to `./`. If your `tsconfig.json` sits outside `src`, set `"rootDir": "./src"`.
- `noUncheckedSideEffectImports` is on by default.

These now error: `target: es5`, `downlevelIteration`, `moduleResolution: node` (`node10`) and `classic`, `module` set to `amd`/`umd`/`systemjs`/`none`, `baseUrl`, setting `esModuleInterop` or `alwaysStrict` to `false`, `import ... assert {}` (use `with {}`), and the `module` keyword for namespace declarations.

The direction is clear from that list: TypeScript is dropping what existed for the ES5 and CommonJS era.

A small fun one: template literal types now preserve Unicode code points. An emoji like `"😀"` no longer gets split into two surrogate halves when you slice strings at the type level.

### Side by side with TS 6

TS 7.0 **has no API** for tools. Anything that imports `typescript` directly (typescript-eslint, for example) still needs TS 6. The team ships `@typescript/typescript6`, which provides a `tsc6` binary and re-exports the TS 6.0 API. The 7.0 post suggests this setup to keep both:

```json
{
  "devDependencies": {
    "@typescript/native": "npm:typescript@^7.0.2",
    "typescript": "npm:@typescript/typescript6@^6.0.2"
  }
}
```

The missing API is also why Vue, Svelte, MDX and **Astro** could not use TS 7 in the editor. Those tools are built on Volar, which needs the TS 6 API. This site is still on `typescript@6.0.3` for exactly that reason. 7.1 is where that starts to change.

## TypeScript 7.1 RC: even faster

7.1 includes dozens of performance PRs: checker, parser, union handling, `tsc -b` scheduling, the language server, memory, and a default PGO profile for the compiler. The team measured with the default 4 checkers and `--noEmit`:

| Codebase | TS 7.0 | TS 7.1 RC | Speedup | Memory saved |
|---|---|---|---|---|
| bluesky | 3.97s | 3.3s | 1.2x | 28.0% |
| mui-docs | 19.1s | 8.77s | 2.2x | 49.2% |
| sentry | 17.5s | 12.8s | 1.4x | 27.7% |
| t3code-server | 23s | 16.9s | 1.4x | 29.0% |
| vscode | 19.4s | 14.9s | 1.3x | 26.6% |

The memory numbers caught my eye more than the speed. mui-docs went from 7,043 MiB to 3,580 MiB, nearly half. On a CI runner with little RAM, that can decide whether the build finishes or gets OOM-killed.

## A new API for tools

For the ecosystem, this is the most important part of 7.1. The API is split into entry points:

- `typescript/sync`: a synchronous client.
- `typescript/async`: a `Promise`-based client.
- `typescript/fs`: virtual file systems.
- `typescript/ast`, `typescript/ast/is`, `typescript/ast/factory`: working with the AST.
- `typescript/wasm`: experimental, for the WebAssembly build.

A small example: type-check a file through the API. I ran this against `7.1.1-rc`:

```ts
import { API, formatDiagnostics } from "typescript/sync";

// API and Program are both Disposable: `using` releases them for you
using api = new API();
using program = api.createProgram(["./src/a.ts"], { strict: true, noEmit: true });

const diagnostics = program.getSemanticDiagnostics();
console.log(formatDiagnostics(diagnostics, api));
// src/a.ts(1,7): error TS2322: Type 'string' is not assignable to type 'number'.
```

`API` and `Program` implement `Symbol.dispose`, so they work with `using` (or call `dispose()` yourself). There is a native process behind them, and forgetting to release it leaks memory. Note that this snippet **does not read `tsconfig.json`**, unlike `tsc`.

The API also has **snapshots**: `api.createSnapshot(...)` captures a project's state, and `snapshot.update(...)` derives a new one when files change. Combined with `createFileSystem` and `createFileSystemLayer` from `typescript/fs`, a tool can type-check code that only lives in memory, like a playground or code an AI just generated and has not written to disk.

## Content mappers: Astro, Vue, Svelte, MDX on TS 7

Content mappers are a new plugin point. You register a mapper for a file extension (`.astro`, `.vue`...). It turns that file into a virtual TypeScript file, with mappings back to the original so errors and hovers land in the right place. The idea comes from Volar.

You configure them in `tsconfig.json` under `contentMappers`, each entry with `package`, `extensions` and `options`. Mappers are external code, so `tsc` only runs them with `--runExternalCode`. In VS Code they need workspace trust and content-mapper permission. The `js/ts.contentMappers.enabled` setting turns them off.

The post lists prototypes for Astro, CSS Modules, Ember, MDX, Svelte and Vue. Most are PRs or experimental repos, not official releases. For an Astro project like this one, I will wait for `@astrojs/check` and the Astro extension to support it officially before switching.

There is also a new flag, `--disableDynamicImportExtensionRewriting`. With `--rewriteRelativeImportExtensions`, TS emits a runtime helper that rewrites extensions in `import()` calls with dynamic paths. That helper conflicts when a content mapper sets `outputExtensions` together with an `include` glob, and 7.1 reports an error in that case. The new flag turns the helper off. You then have to make sure the path resolves at runtime yourself.

## Import attributes in ambient modules

Browsers already support `import sheet from "./a.css" with { type: "css" }`, and there are proposals for `type: "text"` and `type: "bytes"`. Until now we wrote `declare module "*.css"`, keyed on the file extension, so the same `.css` file could not get different types based on its attribute.

TS 7.1 lets you declare ambient modules keyed on the attribute:

```ts
// globals.d.ts
declare module "*" with { type: "css" } {
  const sheet: CSSStyleSheet;
  export default sheet;
}

declare module "*" with { type: "text" } {
  const text: string;
  export default text;
}

declare module "*" with { type: "bytes" } {
  const bytes: Uint8Array;
  export default bytes;
}
```

```ts
import sheet from "./theme.css" with { type: "css" };
import readme from "./README.md" with { type: "text" };

document.adoptedStyleSheets = [sheet]; // sheet is a CSSStyleSheet

const n: number = readme;
// Error: TS2322 Type 'string' is not assignable to type 'number'.
```

I ran this with `--module esnext`. Two notes from the post: imports that match these declarations are not checked against the disk, and the declarations are not shipped in the built-in libs. Libraries should not include them in published packages either. Let the app declare them.

## Source phase imports

New syntax, `import source`, gives you a module's "source" without evaluating it. Right now it is most useful for WebAssembly: you get an uninstantiated `WebAssembly.Module`.

```ts
import source addModule from "./add.wasm";

// Instantiate it yourself, pass an import object if needed
const instance = await WebAssembly.instantiate(addModule);
```

It only works with default imports. The dynamic form is `import.source("./add.wasm")`. The type is `AbstractModuleSource`, a new global type in `lib.esnext.d.ts`. You need `--module` set to `esnext`, `nodenext` or `preserve`, plus `esnext` in `--lib` or `--target`. With `--target es2025` I got `Cannot find global type 'AbstractModuleSource'` right away. Recent Node.js already supports source imports for Wasm.

## `--target es2026` and new methods

`es2026` is now a stable value for `--target` and `--lib`. What landed in `--lib es2026`:

```ts
// Precise float summation, no 0.1 + 0.2 drift
Math.sumPrecise([0.1, 0.2, 0.3]);

// Read from a Map, insert if missing
const cache = new Map<string, number[]>();
cache.getOrInsert("a", []).push(1);
cache.getOrInsertComputed("b", (key) => [key.length]);

// Concatenate iterators
Iterator.concat([1, 2], [3]).toArray(); // [1, 2, 3]

// Detect errors, even across realms (iframes, vm)
Error.isError(new Error("x"));

// Uint8Array <-> base64 / hex
new Uint8Array([72, 105]).toBase64(); // "SGk="
```

The list also includes `JSON.rawJSON()` and `Array.fromAsync()`.

`--lib esnext` adds methods that are still proposals:

```ts
// Await several promises, keep the keys
const { user, posts } = await Promise.allKeyed({
  user: fetchUser(),
  posts: fetchPosts(),
});

// Split an iterator into groups of 2
const pages = [...[1, 2, 3, 4, 5].values().chunks(2)]; // [[1, 2], [3, 4], [5]]

// Zip iterators together
const pairs = [...Iterator.zip([[1, 2], ["a", "b"]])]; // [[1, "a"], [2, "b"]]
```

There is also `Promise.allSettledKeyed`, `Iterator.zipKeyed`, `Iterator.prototype.join` and `Iterator.prototype.includes`. `Promise.allKeyed` is the one I want most: no more `Promise.all([a, b])` followed by positional destructuring that breaks when someone reorders the array.

## TypeScript in WebAssembly

7.1 ships an experimental `wasip1` build. The `@typescript/typescript-wasip1-wasm` package contains `lib/tsc.wasm`, which runs in the browser, in VS Code for the Web, or as a WASI command (`tsc` or the LSP) under wasmtime, wasmer or wazero. The [Playground v2](https://www.typescriptlang.org/play/v2/) runs on it too.

## Changes that can break existing code

The "Notable Behavioral Changes" section has two items. The first is `lib.d.ts`: DOM types were regenerated, which can change type-checking results in a few places.

The second deserves more attention. In a distributive conditional type, TS now treats the type parameter in each branch as a new, more specific type that is not interchangeable with the original. The example from the post:

```ts
type Show<A extends number, B extends A> = [A, B];

// A is distributed over each member of the union
type Issue<A extends number, B extends A> = A extends B ? never : Show<A, B>;
```

I ran both versions. `tsc6` (TS 6.0.3) reports nothing. TS 7.1 RC says:

```text
error TS2344: Type 'B' does not satisfy the constraint 'A'.
  'B' is only assignable to the non-distributed 'A', but 'A' has been distributed here.
```

Why: `B extends A` refers to the original `A`, which could be a whole union like `1 | 2`. In the false branch, `A` has been split into a single member, say `1`. `B` could be `2`, which does not satisfy `1`. TS used to let that through. Now it does not.

The fix suggested in the post: drop the unnecessary constraint, or add a conditional check.

:::advanced
### Trying 7.1 RC without breaking your project

The lowest-risk approach is the side-by-side setup from the 7.0 post: keep `typescript` on version 6 for ESLint and older tools, install `@typescript/native` as `typescript@rc`, and run `npx tsc --noEmit` in CI to see if anything new fails. The distributive error above is the first thing I would look for, in utility-type files.

### `--checkers` in CI

Every extra checker costs memory. On a small runner, raising `--checkers` can make things slower because of swapping or OOM. Measure a few values first, or compare against `--singleThreaded`.
:::

## Should you upgrade?

If you already run TS 7.0, 7.1 stable is an easy yes: faster, lighter on memory, and only one notable checker change. Run the RC now to catch issues early.

If you are stuck on TS 6 because of Astro, Vue, Svelte or MDX, like this site, 7.1 opens the door but is not the release to switch on yet. The API and content mappers exist. What is left is waiting for the frameworks to ship official support.

The team says 7.1 is feature-complete and work moves to 7.2. Per the 7.0 post, new feature releases are planned every 3–4 months.

Further reading: [TypeScript Generics](/en/blog/typescript-generics/) if the distributive conditional type part felt dense, and [10 common TypeScript misconceptions](/en/blog/typescript-common-misconceptions/).
