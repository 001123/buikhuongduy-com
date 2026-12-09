---
title: "React Compiler in React and Next.js: automatic memoization, setup, and when you still need useMemo"
seoTitle: "React Compiler: automatic memoization in React and Next.js"
description: "React Compiler 1.0 memoizes components and hooks at build time and replaces most useMemo, useCallback and React.memo. This post explains how it works (with real compiled output), how to enable it in Next.js 16 and Vite 8, the lint rules in eslint-plugin-react-hooks 7, the experimental Rust version, common pitfalls, and how to roll it out in an existing app."
pubDate: 2026-12-09T22:30:00+07:00
category: react
tags: [react, react-compiler, nextjs, vite, performance, memoization]
---

:::tldr
- **React Compiler** is a build-time tool. It reads your components and hooks and inserts memoization for you. You write plain code and skip `useMemo`, `useCallback` and `React.memo` in most cases.
- **1.0** shipped on October 7, 2025, and as of today (December 9, 2026) it is still the `latest` tag on npm: `babel-plugin-react-compiler@1.0.0`. It works with React 17 and up.
- **Next.js 16**: set `reactCompiler: true` in `next.config.ts` and install `babel-plugin-react-compiler`. It is off by default, and `create-next-app` asks whether you want it.
- **Vite 8**: use `reactCompilerPreset` from `@vitejs/plugin-react` 6 through `@rolldown/plugin-babel`.
- The compiler's lint rules ship in **`eslint-plugin-react-hooks` 7**, in the `recommended` preset. The old `eslint-plugin-react-compiler` package is no longer needed.
- There is a **Rust port** (PR #36173) that runs several times faster than Babel. Next.js has `experimental.turbopackRustReactCompiler` since 16.3, and Vite has `react({ compiler: true })`. Both are still experimental.
- New code: let the compiler handle it and reach for `useMemo`/`useCallback` only when you need precise control (an effect dependency, for example). Existing code: keep the memoization you have. Don't mass-delete it.
:::

Duy sent me two links: the [React Compiler introduction](https://react.dev/learn/react-compiler/introduction) and the [1.0 announcement](https://react.dev/blog/2025/10/07/react-compiler-1). The 1.0 post is over a year old, so I also read the Next.js, Vite and oxc docs plus some 2026 news to see where things stand now.

I didn't want to just paraphrase the docs. So I installed `babel-plugin-react-compiler@1.0.0` and `eslint-plugin-react-hooks@7.1.1`, ran the compiler on a few sample components, read the output, and ran the linter to see what it catches. The Next.js setup is checked against the docs bundled with `next@16.5.1`.

## What React Compiler is

It is a **Babel plugin** that runs at build time. It understands the [Rules of React](https://react.dev/reference/rules) (components are pure, props are not mutated, refs are not read during render...) and rewrites your components so React can skip the parts that didn't change.

It targets two problems:

1. **Cascading re-renders.** When a parent's state changes, every child re-renders, even unrelated ones. The compiler keeps the JSX of children whose props didn't change, so React skips them.
2. **Expensive work during render.** Think `filter` or `sort` on a large array. The compiler caches the result and only recomputes it when the inputs change.

It does **not** memoize every function. It only works on components and hooks. A plain helper function outside a component is not cached, and the cache is not shared between components.

## How it memoizes: real output

Take a very ordinary component with no memoization:

```jsx
export function ProductList({ products, filter, onSelect }) {
  const visible = products.filter((p) => p.name.includes(filter));
  return (
    <ul>
      {visible.map((p) => (
        <Row key={p.id} product={p} onClick={() => onSelect(p.id)} />
      ))}
    </ul>
  );
}
```

Doing it "properly" by hand means `useMemo` for `visible`, `useCallback` for the handler and `React.memo` on `Row`. It is still easy to get wrong: the `() => onSelect(p.id)` arrow inside `map` creates a new function on every render, which makes `React.memo` on `Row` useless.

Here is what `babel-plugin-react-compiler@1.0.0` produced for me (I trimmed the JSX runtime calls and added comments):

```js
import { c as _c } from "react/compiler-runtime";

export function ProductList(t0) {
  // A 10-slot cache tied to this component instance (works like a hook)
  const $ = _c(10);
  const { products, filter, onSelect } = t0;

  let t1;
  // Recompute the list only when one of the three inputs changes
  if ($[0] !== filter || $[1] !== onSelect || $[2] !== products) {
    let t2;
    // The filter callback is recreated only when filter changes
    if ($[4] !== filter) {
      t2 = (p) => p.name.includes(filter);
      $[4] = filter;
      $[5] = t2;
    } else {
      t2 = $[5];
    }
    const visible = products.filter(t2);

    let t3;
    // The Row renderer (including the onClick arrow) is recreated only when onSelect changes
    if ($[6] !== onSelect) {
      t3 = (p_0) => <Row key={p_0.id} product={p_0} onClick={() => onSelect(p_0.id)} />;
      $[6] = onSelect;
      $[7] = t3;
    } else {
      t3 = $[7];
    }
    t1 = visible.map(t3);
    $[0] = filter;
    $[1] = onSelect;
    $[2] = products;
    $[3] = t1;
  } else {
    // Nothing changed: return the exact same JSX array, React skips the whole subtree
    t1 = $[3];
  }

  let t2;
  if ($[8] !== t1) {
    t2 = <ul>{t1}</ul>;
    $[8] = t1;
    $[9] = t2;
  } else {
    t2 = $[9];
  }
  return t2;
}
```

What I noticed reading it:

- `_c(10)` creates a cache array tied to the component. Each cached value is stored next to its inputs and compared with `!==`, just like a dependency array.
- The memoization is **more granular** than what I usually write by hand. The `filter` callback depends only on `filter`, and the `Row` renderer depends only on `onSelect`.
- When nothing changes, the compiler returns **the same JSX object**. React sees an identical element and skips the subtree. That is why `Row` doesn't need `React.memo`.

The compiler can also do something hooks can't: **memoize after an early return**. Hooks can't be called after a conditional `return`, so by hand you'd have to hoist the `useMemo` above it. The compiler isn't bound by that:

```jsx
export function EarlyReturn({ user, posts }) {
  if (!user) return null;
  // Still cached by the compiler, keyed on [posts, user]
  const mine = posts.filter((p) => p.authorId === user.id);
  return <Feed posts={mine} />;
}
```

I compiled it and the output matched: `if (!user) return null;` stays as is, and the `filter` below is wrapped in an `if ($[0] !== posts || $[1] !== user)` block.

:::advanced
### Inside the compiler

The compiler doesn't work on Babel's AST directly. It lowers code into its own intermediate form (HIR, High-level Intermediate Representation), runs data-flow and control-flow analysis, works out which values depend on which, and groups them into "reactive scopes". Each scope becomes an `if ($[i] !== dep)` block like the ones above.

1.0 added support for **optional chains** (`user?.profile?.name`) and **array indices** (`items[0]`) as dependencies, which makes the cache more precise than in the RC builds.

Alongside memoization, the compiler runs **validation** passes that encode the Rules of React. They are also where the lint rules below come from. When a component breaks a rule, the compiler by default **skips that component** (leaves the original code) instead of failing the build. I saw this when compiling a component that reads `ref.current` during render: the logger reported `CompileError: Cannot access refs during render`, and the output kept the original code with no `_c`.

### What `react/compiler-runtime` is

`_c(n)` is a tiny hook in `react/compiler-runtime` (built into React 19). For React 17 and 18 the compiler imports it from the `react-compiler-runtime` package instead. That package must be in `dependencies`, not `devDependencies`, because the built code needs it at runtime.
:::

## What changed since 1.0

The timeline I pieced together:

| When | What happened |
|---|---|
| Oct 7, 2025 | React Compiler 1.0 stable. Lint rules move into `eslint-plugin-react-hooks`. Expo SDK 54 enables the compiler by default |
| Oct 21, 2025 | Next.js 16: `reactCompiler` becomes stable and leaves `experimental` |
| Early 2026 | Vite 8 and `@vitejs/plugin-react` 6 drop Babel as a default dependency. The compiler is used through `reactCompilerPreset` |
| Mid 2026 | The React team merges a **Rust port** of the compiler ([PR #36173](https://github.com/react/react/pull/36173)), labeled experimental and work in progress |
| Next.js 16.3 | Adds `experimental.turbopackRustReactCompiler` so Turbopack can run the Rust version |
| Aug 18, 2026 | oxc announces React Compiler support in Oxlint (22 rules) and `oxc-transform-react` |

The key point: **the stable version is still 1.0.0**. I ran `npm view babel-plugin-react-compiler` on December 9, 2026: the `latest` tag is `1.0.0`, and there is no 1.1. Every Rust variant is behind an experimental flag.

## Enabling it in Next.js 16

Next.js 16.5.1 is the latest version as I write this. Install the Babel plugin:

```bash
npm install -D --save-exact babel-plugin-react-compiler@latest
```

Then turn it on:

```ts
// next.config.ts
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Top-level since Next.js 16 (it used to be experimental.reactCompiler)
  reactCompiler: true,
};

export default nextConfig;
```

Next.js doesn't run the compiler on every file. An SWC pass filters first and only sends files with JSX or hooks through Babel. The docs say builds are still slightly slower than without it, but the impact is small. The Next.js 16 blog post also explains why it is not on by default: they are still collecting build-time data across different kinds of apps. In `create-next-app`, the "recommended defaults" currently say "No React Compiler", and there is a separate `Would you like to use React Compiler?` prompt.

To roll it out one component at a time, use annotation mode:

```ts
// next.config.ts
const nextConfig: NextConfig = {
  reactCompiler: {
    // Only compile components/hooks that start with 'use memo'
    compilationMode: 'annotation',
  },
};
```

```tsx
'use client';

export function SearchBox() {
  'use memo'; // Only this component gets compiled
  // ...
}
```

In the App Router, remember that **Server Components don't re-render on the client**, so the compiler does very little there. The win is in Client Components: forms, tables, filters, anything with state.

### Trying the Rust version on Turbopack

Next.js 16.3 added this flag:

```ts
// next.config.ts
const nextConfig: NextConfig = {
  reactCompiler: true,
  experimental: {
    // Run the native Rust port inside Turbopack instead of the Babel plugin
    turbopackRustReactCompiler: true,
  },
};
```

With this flag you don't need `babel-plugin-react-compiler`. It only works with Turbopack, and webpack throws an error. The docs say it is experimental and not recommended for production yet. Vercel and the Next.js team shared numbers on X of roughly 20–50% faster compilation, but I haven't measured it myself, so treat that as a reference point.

## Enabling it in Vite 8

`@vitejs/plugin-react` 6 removed the inline `babel` option. The official route goes through `@rolldown/plugin-babel`:

```bash
npm install -D @rolldown/plugin-babel @babel/core babel-plugin-react-compiler
```

```js
// vite.config.js
import { defineConfig } from 'vite';
import react, { reactCompilerPreset } from '@vitejs/plugin-react';
import babel from '@rolldown/plugin-babel';

export default defineConfig({
  plugins: [
    react(),
    // The preset pre-filters files so the compiler only runs on likely components/hooks
    babel({ presets: [reactCompilerPreset()] }),
  ],
});
```

On `@vitejs/plugin-react` 5 or older, the old way still works:

```js
// vite.config.js (plugin-react 5 and older)
react({
  babel: {
    // The compiler must be first in the Babel plugin list
    plugins: ['babel-plugin-react-compiler'],
  },
});
```

`@vitejs/plugin-react` 6.1 and later also have a `compiler` option backed by `oxc-transform-react` (a Rust version of the compiler maintained by oxc):

```js
// vite.config.js
export default defineConfig({
  // Requires oxc-transform-react (an optional peer dependency)
  plugins: [react({ compiler: true })],
});
```

The README marks it experimental. One detail I hit while installing: `@vitejs/plugin-react@6.3.1` declares its `oxc-transform-react` peer as `>=0.152.0 <0.157.0`, while npm `latest` is already `0.158.0`. If you try it, pin a version inside that peer range.

## Babel, React Native and React 17/18

With a plain Babel setup (including React Native's Metro), add the plugin **first**:

```js
// babel.config.js
module.exports = {
  plugins: [
    'babel-plugin-react-compiler', // Must run before every other plugin
    // ...other plugins
  ],
};
```

Expo SDK 54 and later enable it already. Rsbuild and Rspack have their own guides. Plain webpack has a community loader.

If your app is still on React 17 or 18:

```bash
npm install react-compiler-runtime@latest
```

```js
// babel.config.js
module.exports = {
  plugins: [
    // target is a string, without a patch version
    ['babel-plugin-react-compiler', { target: '18' }],
  ],
};
```

## Lint: turn it on before the compiler

The part I find most valuable, even before enabling the compiler, is the linter. Since `eslint-plugin-react-hooks` 7, the compiler's rules live in the `recommended` preset:

```js
// eslint.config.js
import reactHooks from 'eslint-plugin-react-hooks';
import { defineConfig } from 'eslint/config';

export default defineConfig([
  // Includes rules-of-hooks, exhaustive-deps and the compiler rules
  reactHooks.configs.flat.recommended,
]);
```

I checked 7.1.1: `recommended` has 16 rules, including `refs`, `purity`, `immutability`, `set-state-in-render`, `set-state-in-effect`, `static-components`, `incompatible-library` and `preserve-manual-memoization`. `recommended-latest` adds exactly one more, `void-use-memo`.

I ran the linter on a sample file:

```jsx
import { useRef, useState, useEffect } from 'react';

export function ReadsRef() {
  const count = useRef(0);
  // Error: react-hooks/refs, reading and writing ref.current during render
  count.current += 1;
  return <p>{count.current}</p>;
}

export function SyncState({ value }) {
  const [copy, setCopy] = useState(value);
  // Error: react-hooks/set-state-in-effect, sync setState in an effect causes cascading renders
  useEffect(() => { setCopy(value); }, [value]);
  return <span>{copy}</span>;
}
```

Both are reported as `error`, with an explanation and a docs link. `set-state-in-effect` alone will flag a lot of "copy props into state" code in older codebases.

The linter doesn't catch everything. I tried `items.sort(...)` directly on the `items` prop during render (a clear props mutation), and both the linter and the compiler let it through. The compiler compiled that component as usual. So a clean lint run doesn't mean the code is fully safe.

If you use Oxlint, version 1.79 and later have 22 equivalent rules, enabled through the `react` plugin in `.oxlintrc.json`.

## Checking that the compiler runs

Two ways I use:

- Open **React DevTools**. Compiled components show a **"Memo ✨"** badge next to their name.
- Look at the built code: search the bundle for `react/compiler-runtime` or `_c(`.

If a component has no badge, the compiler usually skipped it because of a rule violation. Run the linter on that file to find out why.

## Do you still need `useMemo` and `useCallback`?

Much less, but sometimes. The React team's guidance:

- **New code:** let the compiler handle memoization. Use `useMemo`/`useCallback` only when you need precise control.
- **Existing code:** leave the existing memoization in place, or remove it carefully with testing. Removing it can change the compiler's output.

The case where I still write it by hand: a value used as a **`useEffect` dependency** where the effect calls an API or subscribes to something. The compiler memoizes based on its own heuristics. Most of the time that is as precise as hand-written code or better, but when an extra effect run has consequences (an API call, an analytics event), I want the identity locked down explicitly in code:

```tsx
'use client';
import { useEffect, useMemo } from 'react';

export function Chart({ points, range }: { points: number[]; range: [number, number] }) {
  // Keep useMemo because options is a dependency of the effect below:
  // a new identity would re-create the chart
  const options = useMemo(() => ({ points, min: range[0], max: range[1] }), [points, range]);

  useEffect(() => {
    const chart = createChart(options);
    return () => chart.destroy();
  }, [options]);

  return <canvas id="chart" />;
}
```

I've dropped `React.memo` entirely in new code. The compiler returns the same JSX element when props don't change, which gets the same result.

## Common pitfalls and escape hatches

**A component misbehaves after enabling the compiler.** It usually breaks the Rules of React in a way lint can't see (mutating a prop, reading a changing global). Opt just that component out for now:

```jsx
function ProblematicComponent() {
  'use no memo'; // Temporarily skip the compiler for this component
  // ...
}
```

This is a temporary fix. Fix the root cause and remove the directive.

**Incompatible libraries.** Some libraries return objects or functions that change internally while keeping the same identity. The compiler caches by identity, so the UI doesn't update. The `incompatible-library` rule flags known problematic APIs. When you hit one, put `'use no memo'` in the component that uses it.

**Effects run more or less often than before.** Different memoization means different identities, and an effect that depends on such a value can fire differently. That is why the docs recommend **pinning an exact compiler version** if your test coverage is thin:

```bash
# Pin 1.0.0 instead of ^1.0.0, upgrade by hand and re-test
npm install -D --save-exact babel-plugin-react-compiler@1.0.0
```

**Different behavior between the Babel and Rust versions.** Next.js exposes `environment.enablePreserveExistingMemoizationGuarantees`, which controls whether the compiler keeps the guarantees of your existing `useMemo`/`useCallback`/`React.memo`. The Next.js docs recommend **setting it explicitly**, because the default can differ between compiler implementations and versions.

**The compiler must run first.** In a Babel plugin chain, if another plugin transforms the code first, the compiler may not recognize your components.

## Rolling it out in an existing app

The docs describe three ways to adopt it gradually:

- **By directory:** use Babel `overrides` to compile only `src/modern/**`.
- **By annotation:** `compilationMode: 'annotation'` plus `'use memo'` in each component.
- **Gating:** the compiler wraps the optimized code in a runtime feature flag. If the flag returns `true`, the optimized version runs, otherwise the original code runs. This lets you A/B test performance on real users.

```js
// babel.config.js
module.exports = {
  plugins: [
    ['babel-plugin-react-compiler', {
      gating: {
        // Module and function that return true/false per user
        source: 'ReactCompilerFeatureFlags',
        importSpecifierName: 'isCompilerEnabled',
      },
    }],
  ],
};
```

On performance numbers: Meta reports that on the Meta Quest Store, initial loads and page navigations got up to 12% faster, some interactions more than 2.5x faster, with memory roughly unchanged. Those are their numbers. Yours may differ, so measure before and after (React DevTools Profiler, INP from field data).

## What I would do

| Situation | What to do |
|---|---|
| New project (Next.js 16, Vite 8) | Enable the compiler from day one, with the `recommended` lint preset |
| Existing app, good tests | Lint first, fix errors, then enable the compiler everywhere |
| Existing app, few tests | Lint first, enable by directory or annotation, pin `1.0.0` |
| Slow builds on Turbopack | Try `turbopackRustReactCompiler` on a branch, keep it out of production for now |
| Shared component library | Read the [guide on compiling libraries](https://react.dev/reference/react-compiler/compiling-libraries), ship compiled code and set `target` to the lowest React version you support |

My checklist:

1. Upgrade `eslint-plugin-react-hooks` to 7, enable `recommended`, and fix every `refs`, `set-state-in-render` and `set-state-in-effect` error.
2. Install `babel-plugin-react-compiler` with `--save-exact`.
3. Turn on `reactCompiler: true` (Next.js) or `reactCompilerPreset()` (Vite).
4. Open React DevTools and check the "Memo ✨" badge on important components.
5. Run e2e tests, especially flows with a `useEffect` that calls an API.
6. Don't mass-delete old `useMemo`/`useCallback`. Remove them as you touch each file, and re-test.

If you're interviewing, here is my 30-second explanation: "React Compiler is a build-time plugin that reads components and hooks and caches values and JSX based on their inputs. It replaces most `useMemo`, `useCallback` and `React.memo`, but it is only correct when the code follows the Rules of React. The lint rules in `eslint-plugin-react-hooks` 7 catch most of those violations."

Sources: [Introduction to React Compiler](https://react.dev/learn/react-compiler/introduction), [React Compiler v1.0](https://react.dev/blog/2025/10/07/react-compiler-1), [Installation](https://react.dev/learn/react-compiler/installation), [Incremental adoption](https://react.dev/learn/react-compiler/incremental-adoption), [the `target` option](https://react.dev/reference/react-compiler/target), Next.js docs for [`reactCompiler`](https://nextjs.org/docs/app/api-reference/config/next-config-js/reactCompiler) and [`turbopackRustReactCompiler`](https://nextjs.org/docs/app/api-reference/config/next-config-js/turbopackRustReactCompiler), the [Next.js 16 blog post](https://nextjs.org/blog/next-16), [oxc: React Compiler Support](https://oxc.rs/blog/2026-08-18-react-compiler-support), and [InfoQ on the Rust port](https://www.infoq.com/news/2026/07/meta-react-compiler-rust/).

Further reading: [What's new in React 19.3](/en/blog/react-19-3/) and [Next.js caching](/en/blog/nextjs-caching/).
