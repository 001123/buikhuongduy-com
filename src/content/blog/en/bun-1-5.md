---
title: "What's new in Bun 1.5? AOT compilation, built-in check/lint/fmt and Vitest support"
seoTitle: "What's new in Bun 1.5? AOT compiler, lint/fmt and Vitest"
description: "A practical summary of Bun 1.5 with local tests: ahead-of-time compilation via bun compile, built-in bun check/lint/fmt, native Vitest support in bun test, 16 C/C++ libraries replaced with Rust, and the breaking changes to check before upgrading."
pubDate: 2026-12-19T22:15:00+07:00
category: devops
tags: [bun, typescript, javascript, tooling, release]
---

:::tldr
- **`bun compile`** compiles TypeScript and JavaScript ahead of time (AOT) into native machine code, using TypeScript types to optimize layouts. Claude Code cut memory and CPU by 40% after switching. Adding `--trim` brings a hello world binary down to roughly 20 MB.
- **Built-in toolchain:** `bun check` (TypeScript 7.1 type checker, up to 3.7x faster than `tsc` 7.1), `bun lint` (1,048 rules, reads existing ESLint and oxlint configs), and `bun fmt` (Prettier-compatible).
- **`bun test`** now ships `"vitest"` as a built-in module, running Vitest suites (`vi.hoisted`, `vi.mock`, `test.extend`, `jsdom`/`happy-dom`) without installing `vitest`.
- **16 C/C++ libraries replaced with Rust** (5.7x faster gzip, up to 30x faster Brotli, 18x faster `structuredClone()`, no more libuv on Windows). Idle servers use 71–91% less CPU.
- **Breaking changes to watch:** `Bun.serve()` and `bun build` now default to production; async assertions in `bun test` require `await`; top-level `vi.mock()` calls are hoisted and no longer leak across files.
:::

On December 18, 2026, the Bun team released [Bun 1.5](https://bun.com/blog/bun-v1.5). The official announcement is an 89-minute read covering everything shipped since 1.4.0.

I read through the release notes, installed Bun 1.5.0 on Linux x64 to try `bun compile`, `bun check`, `bun lint`, `bun test` with Vitest, and `bun build --library`, and narrowed it down to what actually changes day-to-day development and production deploys.

## `bun compile`: ahead-of-time compilation to machine code

Previously, `bun build --compile` bundled your JavaScript with the Bun runtime and still executed it on the JIT. Every process start had to parse code, load bytecode, and warm up the JIT again.

In 1.5, `bun compile` compiles your application ahead of time (AOT) into a native executable. npm packages, CommonJS, `Proxy`, and `any` keep working.

```sh
bun compile ./server.ts
./server
```

Your TypeScript types now make runtime execution faster. `bun compile` runs `bun check` first, then uses type and dataflow analysis to give objects fixed memory layouts like structs in Go or Rust. For tagged unions (such as `{ kind: "circle"; r: number } | { kind: "square"; side: number }`), the generated machine code checks an integer tag in the object header instead of comparing the string `"circle"`.

Because TypeScript types aren't sound at runtime (for example, values coming out of `JSON.parse()`), the compiler never blindly trusts them. If a value fails a check, execution falls back to a slower path and returns the exact same result as `bun run`. When you want to find slow spots, `bun compile ./main.ts --explain` points out the worst lines and suggests concrete fixes.

### Real-world numbers and the AOT vs. JIT trade-off

The first production deployment cited by the Bun team is Claude Code (starting in v2.1.339). Moving from Bun's JIT to AOT delivered:

- 40% less memory and 40% less CPU.
- 20% faster startup and a 22% smaller binary.

Here are several benchmark numbers from the release post on Linux x64, compared against Bun's JIT and Node.js 26.15:

| App | Startup (AOT / JIT / Node) | Peak RAM (AOT / JIT / Node) |
|---|---|---|
| Express | **22 ms** / 78 ms / 112 ms | **53 MiB** / 88 MiB / 98 MiB |
| Fastify | **22 ms** / 103 ms / 140 ms | **51 MiB** / 88 MiB / 178 MiB |
| Hono | **9 ms** / 22 ms / 104 ms | **36 MiB** / 56 MiB / 173 MiB |
| Prettier (CLI) | **19 ms** / 64 ms / 101 ms | **49 MiB** / 78 MiB / 87 MiB |

Another striking benchmark: compiling TypeScript 6 (`tsc`) with `bun compile` and zero source changes, then type-checking Effect 4.1. Wall time dropped from 17.9 s (Bun JIT) and 18.2 s (Node 26) down to **5.2 s** (1,052 MiB RSS), close to single-threaded TypeScript 7.1 in Go at 4.0 s.

There is a real trade-off. CLIs, serverless functions, and freshly deployed servers benefit immediately because there is no warm-up penalty. On long-running servers after 20 seconds of warm-up, Bun's JIT can still beat AOT on steady-state CPU: across 100,000 warmed-up requests, compiled Express was about 11% slower than Bun JIT (5.1 s vs. 4.8 s) and Fastify about 20% slower (4.4 s vs. 3.6 s). Compare with `--no-aot` before switching a long-lived backend.

### Trimming binary size and sharing one runtime

I compiled a small TypeScript file on Linux x64 four ways with Bun 1.5.0:

| Command | Measured size | Notes |
|---|---|---|
| `bun build --compile` (JIT) | 154 MiB | Includes Bun CLI and JIT |
| `bun compile` (AOT) | 70.8 MB | Drops CLI and JIT by default |
| `bun compile --trim` | 20.9 MB | Trimmed 50 MB of unused Bun/Node APIs |
| `bun compile --no-compile-runtime` | 0.7 MB | Writes `.aot` only; run via `bun --aot-program-file` |

With `--trim`, removed API names still exist so checks like `typeof HTMLRewriter` keep working; calling a trimmed API throws `ERR_FEATURE_REMOVED` with instructions to keep it. `--no-compile-runtime` pays off when running multiple services on the same host: the Bun team measured 10 servers sharing one runtime at 65 MiB total RAM versus 228 MiB as standalone executables. The catch is that you must rebuild whenever you upgrade Bun.

### Caveats before shipping `bun compile`

- Type errors fail the build, and you can only compile for the platform you are currently running on.
- Builds default to production and ignore `.env` and `bunfig.toml` unless configured otherwise.
- Dynamic `import()` only loads modules included in the build (unless you pass `--aot-allow-code-from-disk`). Files read via `node:fs` or `Bun.file()` must be embedded with `--asset`.
- You cannot patch most built-in methods or hook the module loader, so OpenTelemetry auto-instrumentation, macros, and debugger breakpoints do not work yet.

## Built-in toolchain: `bun check`, `bun lint`, `bun fmt`

Consolidating the JavaScript toolchain into a single binary has been a clear theme this year (similar to [VoidZero's Vite+](/en/blog/vite-2026/)). Bun 1.5 puts all three core checks right in the CLI:

```sh
bun check  # type check
bun lint   # lint
bun fmt    # format
```

One detail I ran into immediately on this blog's repository: if your `package.json` already defines a script named `check`, `lint`, `fmt`, or `compile` (this site has `"check": "astro check"`), running `bun check` executes your script. Pass `--no-script` to invoke Bun's built-in command instead.

### `bun check`: fast TypeScript 7.1 type checking

`bun check` is a port of `typescript-go`. It reads `tsconfig.json`, runs across all CPU cores, and needs no `typescript` package installed. Bun 1.5 updates it to target [TypeScript 7.1](/en/blog/typescript-7-1-rc/), adds incremental checks (`bun check -i`), and introduces `--no-follow-imports` for pre-commit hooks (loading the whole project while reporting errors only in the files you pass).

| Project | `bun check` | `tsc` 7.1 | Memory (`bun check` / `tsc` 7.1) |
|---|---|---|---|
| Effect (905 files) | **0.86 s** | 3.22 s | **543 MiB** / 1,468 MiB |
| Playwright | **0.27 s** | 0.94 s | **278 MiB** / 589 MiB |
| Hono | **0.14 s** | 0.31 s | **109 MiB** / 177 MiB |

With incremental checks (`bun check -i`) on Playwright's 721 files, a no-change run takes 9 ms (vs. 270 ms in `tsc -i`), and changing an exported signature takes 113 ms (vs. 1,055 ms). You can also pass `--check` to `bun run`, `bun test`, or `bun build` to fail fast on type errors.

Two things to keep in mind: there is no language server yet, so your editor still relies on TypeScript. And when I ran `bun check --no-script` on this Astro site, it checked 31 files in 241 ms but failed on the virtual `astro:content` module. Even though `bun check` supports TS 7.1 content mappers (with `--runExternalCode`), Astro, Vue, and Svelte projects should wait for official framework mappers before dropping `astro check`.

### `bun lint`: 1,048 rules with ESLint and oxlint configs

`bun lint` ships with 1,048 built-in rules covering ESLint, typescript-eslint, React/React Hooks/React Compiler, unicorn, import, jsx-a11y, Jest, Vitest, `bun:test`, Next.js, and Markdown. Without a config file, it applies recommended defaults and automatically turns on React hooks rules when `react` is in `package.json`. Running `bun lint --no-script src` across the 28 JS/TS files in this blog finished in **8.57 ms**.

62 of those rules are type-aware (`--type-aware`, including `no-floating-promises`). They reuse `bun check`'s type checker in the same process, without `typescript` or `oxlint-tsgolint`. On Effect's source (496 files) with `typescript-eslint`'s `recommendedTypeChecked`:

- `bun lint`: **0.64 s**, 310 MiB RSS.
- ESLint 10.16 (`--concurrency=8`): 19.9 s, 10,238 MiB RSS.
- Against oxlint 1.94 on matching configs: 1.6x faster on VS Code `correctness`, 5.1x faster with 6 categories and 11 plugins, and 4.1x faster on `--type-aware`.

`bun lint` reads `eslint.config.*`, `.eslintrc.*`, `.oxlintrc.json`, and `oxlint.config.ts` directly, and honors `eslint-disable` comments. Running `bun lint --doctor` shows which rules run natively, which still run through JS plugins from `node_modules`, and which packages you can uninstall. JS plugins still execute in JavaScript with limited type info, and there is no editor LSP yet.

### `bun fmt`: Prettier-compatible formatting

`bun fmt` matches Prettier 3.9.9 byte for byte on 9,648 of its 9,731 formatting tests, with a JavaScript printer ported from `oxc_formatter`. It handles JS, TS, JSX, CSS/SCSS/Less, HTML, Vue, Svelte, JSON, YAML, TOML, Markdown, and MDX, and includes import sorting plus built-in Tailwind, Svelte, and `package.json` plugins.

On Prettier's own repo (2,615 files), `bun fmt --check` takes 50 ms compared to 9.8 s in Prettier 3.10.2. Against oxfmt 0.81.0 on Vite, redocly-cli, and RSSHub, it runs 2.8–4.2x faster. With `--staged` supported by both commands, a pre-commit hook replacing `lint-staged` becomes a single line:

```sh
bun lint --staged --fix && bun fmt --staged
```

## `bun test` runs Vitest files natively

`"vitest"` is now a built-in module in Bun. Test files importing `{ test, expect, vi } from "vitest"` run under `bun test` with no `vitest` package installed.

`vi` expanded from 15 functions to 45, closing the biggest migration gaps from Vitest:

- Top-level `vi.mock()` and `jest.mock()` are hoisted above imports, with `vi.hoisted`, `importOriginal`, automocking, `__mocks__/`, `{ spy: true }`, and `vi.resetModules()`.
- Fixtures via `test.extend`, `test.for`, and `aroundEach`/`aroundAll`.
- Matchers and helpers including `expect.soft`, `expect.poll`, `vi.waitFor`, and `toMatchFileSnapshot`.
- Reading and updating existing Jest or Vitest `.snap` files in their original format.
- Per-file DOM directives like `// @vitest-environment jsdom` or `happy-dom` (with the corresponding package installed).

I tested a standalone file importing `vitest` with `vi.hoisted` and `vi.mock(..., async (importOriginal) => ...)` in an empty directory with no `node_modules`. `bun test` passed in 7 ms.

On a generated suite of 320 test files (each loading jsdom, react-dom, and Testing Library) across 16 workers, `bun test --parallel=16` finished in **11.3 s** (5.96 GB RAM), compared to Vitest 3.2.7 `vmThreads` at 45.3 s (18.9 GB) and `forks` at 71.6 s (3.38 GB). A new `--isolate=modules` mode isolates modules, mocks, and DOM windows per file while sharing one global object to keep JIT code warm. Bun also fixed a mock memory retention bug that cut an 80-file mocked suite from 1,591 MB down to 215 MB.

Some Vitest features are still missing: `bun test` does not read `vitest.config.ts` (move settings into `[test]` in `bunfig.toml`), and browser mode, `bench`, in-source tests, and Chai chains like `expect(x).to.equal(y)` are unsupported.

## 16 C/C++ libraries replaced with Rust and production tuning

After rewriting Bun's core in Rust in 1.4, version 1.5 replaces 16 C and C++ libraries that parse untrusted inputs or sit on hot paths: compression (zlib-ng, libdeflate, brotli, zstd), image codecs (libspng, libjpeg-turbo, libwebp), archives (libarchive), HTTP parsers (picohttpparser, llhttp, ls-hpack), DNS (c-ares), ICU, HdrHistogram, the memory allocator (replacing mimalloc), and libuv on Windows.

The parsers and codecs compile with `#![forbid(unsafe_code)]`, calling SIMD kernels (via C++ Highway or Rust/assembly) only in hot inner loops. To avoid introducing regressions, the team ran differential fuzzers against the original C libraries (38 billion PNG decodes alone), replayed all 86 historical libpng CVEs plus libarchive CVEs, and built a theorem-prover check for out-of-bounds reads in the compression kernels.

Standout numbers from the rewrite:

| Operation | Bun 1.5 | Bun 1.4.0 | Speedup |
|---|---|---|---|
| gzip compress 1 MB (`node:zlib`) | **333 MB/s** | 58.9 MB/s | 5.7x |
| Brotli quality 11 (1 MB) | **14.7 MB/s** | 0.49 MB/s | 30x |
| zstd compress 1 MB | **475 MB/s** | 207 MB/s | 2.3x |
| `structuredClone()` nested object | **182 ns** | 3.29 µs | 18x |
| Stream large file on Windows (IOCP) | **4.34 GB/s** | 0.96 GB/s | 4.5x |

For production services, two idle-state improvements stand out:

- **71–91% less idle CPU.** Previously, occasional requests like a health check kept a GC timer firing every second. The timer now backs off. Over 2 idle minutes with a health check every 10 seconds, Hono and Elysia used 91% less CPU, Fastify 79% less, Express 75% less, and Next.js SSR 71% less.
- **Lower idle memory.** When an app sits idle, JavaScriptCore now drops generated JIT machine code. After 60 seconds of load and 3 minutes idle, Next.js SSR dropped from 192 MB to 111 MB (Node 26 sat at 170 MB).

JavaScriptCore and runtime updates also speed up common code without changes: `for (const [k, v] of map)` is 6.9x faster, `JSON.stringify()` on homogeneous object arrays is 2.3x faster, `n.toLocaleString("en-US")` is 57x faster by reusing formatters, and large `node:http` responses are up to 3.4x faster.

## `bun build`, `bun install`, and notable new APIs

### Publishing libraries with `bun build --dts` and `--library`

You no longer need a separate `tsc` pass to emit `.d.ts` files. `bun build --dts` type-checks first and writes declarations only for files reachable from your entry point, rewriting relative imports to `.js` so `nodenext` consumers work cleanly.

I ran `bun build --library` on a small sample package. It generated `dist/index.js`, `dist/index.d.ts`, `dist/index.aot.ts` (a type-preserving bundle for `bun compile` users), and a ready-to-publish `dist/package.json` with `exports` (including the `"aot"` condition), `types`, and `files` already populated.

The bundler also tree-shakes through `export * as`, dynamic `import()`, and CommonJS default imports, cutting sample bundles for Effect 4.2 and Zod 4.6 by **79%**. Overall build times dropped 14–31%, and `--splitting` merges chunks that always load together while adding `<link rel="modulepreload">` tags for browser builds.

### New runtime APIs

- **HTTP/2 in `Bun.serve()`:** enable with `http2: true` on the same TLS port and `routes`/`fetch` handler. Hits 316k req/s in a Hello World benchmark (vs. 27.7k on Node 26 `node:http2`). WebSockets, server push, and response trailers (needed for gRPC) are not supported over HTTP/2 yet.
- **`Bun.diff`:** creates, parses, and applies unified diffs with the same shape as npm's `diff` package, running 3.6x to 2,466x faster.
- **`Promise.allKeyed()` and `Promise.allSettledKeyed()`:** await an object of promises and get named results back, matching the Stage 3 proposal (and [TS 7.1's](/en/blog/typescript-7-1-rc/) `--lib esnext` types).
- **Zip support in `Bun.Archive`:** multi-threaded zip creation and extraction, outperforming `7z` and `zip`/`unzip` on a 9,018-file archive.
- **`Bun.FetchSession`:** isolates TLS certificates, proxy config, keep-alive settings, and connection pools per group of requests.
- **`import.meta.glob` and `import source`:** supports Vite-style glob imports and suffixes (`?inline`, `?worker`), plus `import source mod from "./add.wasm"` for WebAssembly.
- **Streaming `Bun.write(path, response)`:** streams HTTP responses straight to disk; a 128 MiB download adds 4 MB to peak RAM instead of 137 MB.
- **`Bun.SQL` and `Bun.redis`:** `Bun.SQL` adds `query.cancel()`, streaming `COPY`, `SQL.camel`, and connection reuse across `bun --hot`; `Bun.redis` adds `{ buffer: true }` for binary values and automatic channel resubscription after reconnects.

### `bun install` for CI and monorepos

Bun 1.5 rolls up major package manager upgrades from 1.4.4: Yarn Berry lockfile migration (`yarn.lock` to `bun.lock`), `bun pm fetch` paired with `bun install --offline --frozen-lockfile` for Docker cache layers, `bun publish --recursive` for monorepos, `packageExtensions` matching pnpm/Yarn, and Linux libc detection so Bun downloads only glibc or musl builds instead of both.

## What to check before running `bun upgrade`

Bun 1.5 ships a long list of breaking changes, mostly to make production defaults safer and align behavior with Node.js and Vitest. If you already run Bun, check these six areas first:

1. **`Bun.serve()` defaults to production.** Development mode only turns on with `--hot` or `--watch`. Setting `NODE_ENV=development` no longer enables it. Update `"dev": "bun server.ts"` to `"dev": "bun --hot server.ts"`. Also, `development: false` no longer enables `reusePort` implicitly, so set `reusePort: true` if you bind multiple processes to one port.
2. **`bun build` defaults to production**, regardless of `NODE_ENV`, even with `--watch`. Pass `--development` for dev builds. `--env` now inlines `.env.production` even under `NODE_ENV=test`, so verify staging and test scripts.
3. **`bun test` changes:**
   - `.resolves`, `.rejects`, and `toThrow()` on async functions now return a Promise instead of blocking. Missing `await` lets subsequent assertions run early.
   - Top-level `vi.mock()` and `jest.mock()` are hoisted above imports. Wrap referenced top-level variables in `vi.hoisted()`. Mocks also no longer leak into the next test file.
   - Files importing from `"vitest"` follow Vitest rules: the first argument to `test(...)` is the test context rather than `done`, and a function returned from `beforeEach` runs as teardown (watch out for shorthand arrows like `beforeEach(() => spy.mockClear())`).
4. **An unsettled top-level `await` now exits with code 13**, matching Node.js. If you used `await new Promise(() => {})` to keep a daemon alive, switch to `setInterval(() => {}, 60_000)`.
5. **`bun check` moved to TypeScript 7.1** with no flag to roll back. Code may hit stricter 7.1 checks (such as `TS2344` in distributive conditional types), default `target` is now `es2026`, and projects using `incremental` or `composite` should add `*.tsbuildinfo` to `.gitignore`.
6. **CSS, bundler, and platform changes:** CSS now targets Chrome 111, Firefox 114, and Safari 16.4 (pass `--css-target` for older browsers). Bundled `import * as` namespace objects are read-only. Bun JSX options now override `tsconfig.json` instead of the reverse. Compressed outputs produce different bytes, changing hashes including `bun pm pack` shasums. On Windows, native addons that rely on unsupported libuv symbols (`zeromq` 6, `deasync`) no longer work.

:::advanced
If you are jumping straight from Bun 1.4.0 to 1.5.0 and skipped 1.4.1–1.4.5, watch for a few intermediate changes too:

- **Mutual TLS:** passing `ca` alone to `Bun.serve()` or `node:tls` no longer requires a client certificate; set `requestCert: true`.
- **`fetch()`:** error codes now use errno names (`ECONNREFUSED` instead of `ConnectionRefused`), and TLS verifies against the URL rather than a custom `Host` header.
- **`ws`:** unhandled `'error'` events now throw as uncaught exceptions like Node.js.
- **`Bun.SQL`:** the generic `PASSWORD` env var is no longer read; use `PGPASSWORD` or `MYSQL_PASSWORD`.
:::

## What is worth trying first?

If you maintain TypeScript CLIs, short-lived workers, or serverless handlers, `bun compile --trim` is worth testing right away. Cutting cold starts to tens of milliseconds and dropping memory by 40% without rewriting in Go or Rust pays off immediately.

Even on Node.js or frontend repos where you aren't switching runtimes, `bun lint`, `bun fmt`, and `bun check` can speed up CI and pre-commit hooks to under a second. For existing Bun 1.4 backends upgrading to 1.5, run the full test suite first to catch unawaited async assertions and hoisted mocks, then audit your `Bun.serve()` and `bun build` dev scripts for the new production defaults.
