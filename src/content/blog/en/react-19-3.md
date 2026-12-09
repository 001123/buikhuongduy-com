---
title: "What's new in React 19.3, and which features to adopt now"
seoTitle: "What's new in React 19.3: features worth adopting now"
description: "A summary of React 19.3: <ViewTransition> and Fragment refs are stable, addTransitionType, animated Suspense reveals, use(browser()) to replace the mounted pattern, Context rendered directly in Server Components, and Trusted Types support. With code examples checked against react@19.3.1 and a list of what to adopt first."
pubDate: 2026-12-09T12:30:00+07:00
category: react
tags: [react, react-19, release, view-transitions, server-components]
---

:::tldr
- **React 19.3** shipped on September 9, 2026. The latest patch is **19.3.1** (October 14, 2026). Install: `npm install react@latest react-dom@latest`.
- **`<ViewTransition>`** and **Fragment refs** are now stable, after more than a year in experimental builds.
- **`addTransitionType`** tags an update with its cause, so the same state change can animate differently (next vs. previous, for example).
- Wrap `<Suspense>` in `<ViewTransition>` to animate from fallback to content. Images and fonts inside it wait until they have loaded.
- **`use(browser())`** from `react-dom` is the official way to render a component only on the client. It replaces the `mounted` + `useEffect` pattern.
- Server Components can now render **`<Context value={...}>`** directly, with no `Provider` wrapper component.
- React no longer coerces **Trusted Types** values to strings.
- What I would adopt now: `use(browser())`, Context in RSC, Fragment refs. `<ViewTransition>` is worth using too, but sparingly and on purpose.
:::

On September 9, 2026, the React team announced [React 19.3](https://react.dev/blog/2026/09/09/react-19-3). The post has plenty of interactive demos. After reading it, the question I still had was simple: which of these can I use in a real project today?

I installed `react@19.3.1`, `react-dom@19.3.1` and `@types/react@19.3.3`, rewrote the examples in TSX, ran `tsc --strict` on them, and tried the SSR part. This post walks through each feature and ends with what I would adopt first.

## `<ViewTransition>`: animate components entering, leaving and moving

`<ViewTransition>` wraps a piece of UI. When that piece changes inside a **Transition**, React animates it with the browser's [View Transition API](https://developer.mozilla.org/en-US/docs/Web/API/View_Transition_API). The default animation is a cross-fade.

React picks the kind of animation for you:

- **enter**: the `<ViewTransition>` mounts.
- **exit**: it unmounts.
- **update**: its children change style or content.
- **share**: a named `<ViewTransition>` is removed in one place and added in another (a shared element transition).

The detail that is easiest to miss: **only updates inside a Transition animate**. A plain `setState` is treated as urgent and applies immediately. Updates that do animate come from `startTransition`, a `<Suspense>` reveal, and `useDeferredValue`.

```tsx
import { ViewTransition, startTransition, useState } from 'react';

export function Toggle() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        onClick={() => {
          // Only updates inside startTransition animate
          startTransition(() => setOpen((o) => !o));
        }}
      >
        Open panel
      </button>

      {open && (
        // enter/exit take class names; the animation lives in CSS
        <ViewTransition enter="slide-in" exit="slide-out">
          <aside>Panel</aside>
        </ViewTransition>
      )}
    </>
  );
}
```

The class names map to View Transition pseudo-elements:

```css
/* Panel slides in on mount */
::view-transition-new(.slide-in) {
  animation: 250ms ease-out both slide-from-right;
}

/* Panel slides out on unmount */
::view-transition-old(.slide-out) {
  animation: 200ms ease-in both slide-to-right;
}

@keyframes slide-from-right { from { transform: translateX(100%); } }
@keyframes slide-to-right { to { transform: translateX(100%); } }

/* Respect users who asked for less motion */
@media (prefers-reduced-motion: reduce) {
  ::view-transition-group(*),
  ::view-transition-old(*),
  ::view-transition-new(*) {
    animation: none !important;
  }
}
```

If you want to drive the animation from JavaScript, `<ViewTransition>` has `onEnter`, `onExit`, `onUpdate` and `onShare` props for the [Web Animations API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Animations_API).

Current limit: `<ViewTransition>` only works in the DOM. React Native and other platforms are in progress.

## `addTransitionType`: one state change, two animations

The example in the original post is a carousel. Next and previous both change `currentSlide`, but they should animate in opposite directions. `addTransitionType` labels the update:

```tsx
import { ViewTransition, addTransitionType, startTransition, useState } from 'react';

export function Carousel({ slides }: { slides: string[] }) {
  const [index, setIndex] = useState(0);

  function go(direction: 'next' | 'previous') {
    startTransition(() => {
      // Label this update; React reads the label to pick the animation
      addTransitionType(direction);
      setIndex((i) =>
        direction === 'next'
          ? (i + 1) % slides.length
          : (i - 1 + slides.length) % slides.length,
      );
    });
  }

  return (
    <>
      {/* A new key makes the old slide exit and the new one enter */}
      <ViewTransition
        key={index}
        enter={{ next: 'from-right', previous: 'from-left', default: 'none' }}
        exit={{ next: 'to-left', previous: 'to-right', default: 'none' }}
      >
        <img src={slides[index]} alt="" />
      </ViewTransition>

      <button onClick={() => go('previous')}>Previous</button>
      <button onClick={() => go('next')}>Next</button>
    </>
  );
}
```

`default: 'none'` means an update without a matching label does not animate. I would always set `default`, so some unrelated update touching the component does not trigger a surprise animation.

React also adds each label as a browser view transition type, so you can target it in CSS with `:active-view-transition-type(next)` if you prefer to keep everything in CSS.

## Animating Suspense, images and fonts

Wrap `<Suspense>` in `<ViewTransition>` and React runs an **update** animation from the fallback to the real content when data arrives.

The original post points out a trap. With the defaults, the fallback also fades in, and cached content that should appear instantly gets animated too. The React team's three rules:

- Fallbacks appear immediately, without animation.
- Going from fallback to content animates.
- Children that don't suspend appear immediately, without animation.

The code that follows those rules:

```tsx
import { Suspense, ViewTransition, type ReactNode } from 'react';

export function Section({ children }: { children: ReactNode }) {
  return (
    // Animate only the fallback-to-content update, nothing else
    <ViewTransition update="auto" default="none">
      <Suspense fallback={<p>Loading...</p>}>{children}</Suspense>
    </ViewTransition>
  );
}
```

My favorite part: an `<img>` or a `<style href precedence>` (for a font) inside a `<ViewTransition>` will **trigger Suspense** while it loads. Instead of a layout jump when the image arrives, or text switching fonts halfway, you see the fallback and then an animation to the finished version. Before, you had to preload the image with `new Image()` and manage that state yourself.

## Fragment refs: a ref for a group of elements, no extra `<div>`

Say a component renders several sibling elements, or wraps a third-party component that does not forward `ref`. To measure it, track visibility or move focus, you used to add a wrapper `<div>`. That `<div>` tends to break flex, grid or CSS selectors.

19.3 lets you pass `ref` straight to `<Fragment>`. You get a `FragmentInstance` with these methods:

- `addEventListener`, `removeEventListener`, `dispatchEvent` for first-level children.
- `focus`, `focusLast`, `blur`, which walk nested children depth-first.
- `observeUsing`, `unobserveUsing` to attach an `IntersectionObserver` or `ResizeObserver`.
- `getClientRects`, `getRootNode`, `compareDocumentPosition`, `scrollIntoView`.

An `InView` component like the one in the original post, written in TypeScript:

```tsx
import { Fragment, useEffect, useRef, type FragmentInstance, type ReactNode } from 'react';

type Props = {
  children: ReactNode;
  onChange: (visible: boolean) => void;
};

export function InView({ children, onChange }: Props) {
  const ref = useRef<FragmentInstance>(null);

  useEffect(() => {
    const fragment = ref.current;
    if (!fragment) return;

    const observer = new IntersectionObserver((entries) => {
      // Visible as soon as any child is in the viewport
      onChange(entries.some((e) => e.isIntersecting));
    });

    // The observer watches each first-level child of the Fragment
    fragment.observeUsing(observer);
    return () => {
      fragment.unobserveUsing(observer);
      observer.disconnect();
    };
  }, [onChange]);

  // No extra DOM node, so the layout stays the same
  return <Fragment ref={ref}>{children}</Fragment>;
}
```

A note on types: `FragmentInstance` is imported from `react`, and the DOM methods above are added by `@types/react-dom`. You need both type packages at 19.3 for `observeUsing` to type-check.

This fits design systems well. A `Tooltip`, `Popover` or `InView` can now accept any `children` without asking consumers to forward refs.

## `use(browser())`: client-only components

Some components have nothing meaningful to render on the server: they read `localStorage`, the user's time zone, `window.matchMedia` and so on. The two usual workarounds both have problems:

```tsx
// Old way 1: a mounted flag. Renders twice, easy to forget, repeated everywhere
const [mounted, setMounted] = useState(false);
useEffect(() => setMounted(true), []);
if (!mounted) return null;

// Old way 2: check window. Server and client HTML differ, causing a hydration mismatch
if (typeof window === 'undefined') return null;
```

19.3 adds `browser()` to `react-dom`:

```tsx
import { Suspense, use } from 'react';
import { browser } from 'react-dom';

function TimeZone() {
  // On the server: suspends, so the HTML has the nearest Suspense fallback
  // On the client: doesn't suspend, renders normally after hydration
  use(browser());

  return <span>{Intl.DateTimeFormat().resolvedOptions().timeZone}</span>;
}

export function Footer() {
  return (
    <Suspense fallback={<span>Detecting time zone...</span>}>
      <TimeZone />
    </Suspense>
  );
}
```

I ran `renderToReadableStream` with `react-dom@19.3.1` (my test used `<i>loading</i>` as the fallback). The HTML contains the fallback and a marker telling React to switch to client rendering:

```html
<!--$!--><template data-msg="Switched to client rendering because a component requested it." ...></template><i>loading</i><!--/$-->
```

Since it is `use`, you can call it inside an `if` or after an early return. For example, suspend only when there is no default value:

```tsx
function TimeZone({ defaultValue }: { defaultValue?: string }) {
  if (defaultValue) {
    // A value from the server (a cookie, say) renders on the server as usual
    return <span>{defaultValue}</span>;
  }
  use(browser());
  return <span>{Intl.DateTimeFormat().resolvedOptions().timeZone}</span>;
}
```

The original post suggests the same trick in data hooks: call `use(browser())` only when `options.initialData === undefined`. With initial data, SSR works as normal.

One detail I found in the `.d.ts` files that the post does not mention: `browser(reason?)` takes an optional `reason` (a string or a function). During SSR, React uses it as the `cause` of the recoverable error, which tells you which component pushed that part of the UI to the client.

## Server Components can render Context directly

Server Components still can't **create** Context, but they can now **render** a Context imported from a `'use client'` module. The `UserProvider` wrappers we wrote only to pass server data into the client tree are no longer needed.

Before:

```tsx
// user-context.tsx
'use client';
import { createContext, type ReactNode } from 'react';

export const UserContext = createContext<User | null>(null);

// This component exists only so Server Components can use the Context
export function UserProvider({ currentUser, children }: { currentUser: User; children: ReactNode }) {
  return <UserContext value={currentUser}>{children}</UserContext>;
}
```

After:

```tsx
// user-context.tsx
'use client';
import { createContext } from 'react';

export const UserContext = createContext<User | null>(null);
```

```tsx
// layout.tsx (Server Component)
import type { ReactNode } from 'react';
import { UserContext } from './user-context';

export async function Layout({ children }: { children: ReactNode }) {
  const currentUser = await getCurrentUser();

  // Render the Context on the server, no wrapper needed
  return <UserContext value={currentUser}>{children}</UserContext>;
}
```

One fewer in-between file per Context. Keep in mind that `value` crosses the server/client boundary, so it must be serializable (no functions or class instances).

## Trusted Types

Sites that enforce the CSP `require-trusted-types-for 'script'` make the browser require `TrustedHTML`, `TrustedScript` or `TrustedScriptURL` at sinks like `innerHTML`. Before 19.3, React coerced values with `'' + value`, which turned a policy-checked object back into a plain string, and the browser blocked it.

React now passes the object through and lets the browser check it:

```tsx
// TypeScript's lib.dom has no types for this API yet; install @types/trusted-types
// This runs on the client (it uses window)
const policy = window.trustedTypes?.createPolicy('app', {
  createHTML: (input) => DOMPurify.sanitize(input),
});

export function Article({ html }: { html: string }) {
  // Browsers without Trusted Types still get sanitized HTML
  const safe = policy?.createHTML(html) ?? DOMPurify.sanitize(html);
  // @types/react allows __html to be string | TrustedHTML
  return <div dangerouslySetInnerHTML={{ __html: safe }} />;
}
```

There is no new API. If you don't enforce Trusted Types, there is nothing to do.

## Small changelog items worth knowing

The 19.3 changelog is long. The items I think affect everyday code:

- Transitions now **render independently** instead of being entangled into one render. A slow Transition no longer holds up unrelated ones.
- Strict Mode now **double-invokes Effects during hydration** too, matching client-rendered roots. Effects that don't clean up properly may surface bugs in dev after the upgrade.
- A new warning when `use` is used incorrectly inside a conditional.
- `react-dom` supports `onFullscreenChange` and `onFullscreenError`, `submit` events include the `submitter`, and `onReset` fires when React resets a form after a Server Action.
- `resize` event updates are batched until the next frame.
- Fixes for `useDeferredValue` getting stuck on an old value, and for `useEffectEvent` reading stale values in `forwardRef` / `memo` components.
- A `<ViewTransition>` crash on Mobile Safari is fixed.

:::advanced
### Transitions are no longer entangled

Before, two overlapping `startTransition` calls were batched into the same render, so the fast one waited for the slow one. Picture tab A loading slow data while you open a dropdown that is also a Transition: the dropdown had to wait. In 19.3 each Transition renders on its own (PR #37290). If you once added `flushSync` or split state to work around this, it is worth revisiting.

### Activity and related fixes

Many 19.3 fixes are about `<Activity>`: `useSyncExternalStore` no longer misses store mutations while the tree is hidden, errors in a hidden tree don't escape, portals inside a hidden tree are hidden too, and `<title>` is no longer hoisted to `<head>` after the Activity turns hidden. RSC (Flight) also supports `<Activity>` now. If you use Activity for tabs or screens that keep their state, 19.3 is worth the upgrade.

### Server errors keep their `cause`

`react-server` now transports `Error.cause` and `AggregateError.errors` to the client. Client error boundaries can read the root cause instead of only the message.
:::

## So what should you adopt first?

My ranking for an ordinary React/Next.js codebase:

| Feature | Adopt? | When |
|---|---|---|
| `use(browser())` | Now | Replace every `mounted` flag or `typeof window` check |
| Context in Server Components | Now | Once your framework is on React 19.3 with RSC |
| Fragment refs | When it comes up | When you are adding a `<div>` just to get a ref, especially in a design system |
| `<ViewTransition>` + `addTransitionType` | Selectively | Page transitions, opening panels, carousels, reordering lists |
| `<ViewTransition>` around `<Suspense>` | Selectively | Large images, cards with avatars, places prone to layout shift |
| Trusted Types | Only if needed | When your site enforces `require-trusted-types-for` |

For `<ViewTransition>`, the React team itself says to use it sparingly. Animations everywhere make a UI feel slower. I would start with one place where the benefit is obvious (list to detail, for example), add `prefers-reduced-motion`, and measure INP before and after.

My upgrade checklist:

1. `npm install react@latest react-dom@latest @types/react@latest @types/react-dom@latest`.
2. Run the app in dev with Strict Mode and look for Effects that misbehave after hydration.
3. Search for `setMounted(true)` and `typeof window` in components and replace them with `use(browser())` over time.
4. Find `XxxProvider` components that only wrap `<Context value>` and delete them if only Server Components use them.

Sources: [the React 19.3 post on react.dev](https://react.dev/blog/2026/09/09/react-19-3), the docs for [`<ViewTransition>`](https://react.dev/reference/react/ViewTransition), [`addTransitionType`](https://react.dev/reference/react/addTransitionType), [`<Fragment>`](https://react.dev/reference/react/Fragment), [`browser`](https://react.dev/reference/react-dom/browser), and the [CHANGELOG](https://github.com/react/react/blob/main/CHANGELOG.md).

Further reading: [Next.js caching](/en/blog/nextjs-caching/) if you use Server Components, and [TypeScript Generics](/en/blog/typescript-generics/) for the types in the examples above.
