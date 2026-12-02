---
title: "Caching in Next.js: The 4 Cache Layers, Revalidation and \"use cache\""
seoTitle: "Caching in Next.js 15 and 16: Cache Layers and use cache"
description: "Next.js has 4 cache layers: Request Memoization, Data Cache, Full Route Cache and Router Cache. This post explains each one in a sentence and an example, then covers revalidation, what changed in Next 15, and \"use cache\" with cacheLife and cacheTag in Next 16."
pubDate: 2026-12-02T08:00:00+07:00
category: nextjs
tags: [nextjs, caching, react, interview]
---

:::tldr
- **Caching means remembering a result so you don't redo the work.** Next.js remembers things in 4 places: the Router Cache in the browser, and the Full Route Cache, Data Cache and Request Memoization on the server.
- **Request Memoization** dedupes identical fetches within **one render**. The **Data Cache** keeps fetch results across **many requests and users**.
- **Full Route Cache** stores whole static pages (HTML + RSC payload) from build time. **Router Cache** keeps visited pages in the browser until a reload.
- **Revalidation** throws the old copy away: on a timer (`revalidate: 60`) or on an event (`revalidatePath`, `revalidateTag`).
- **Next 15** dropped caching by default: fetch, GET Route Handlers and dynamic pages in the Router Cache are no longer cached automatically.
- **Next 16** adds `"use cache"` (enabled with `cacheComponents: true`): everything is dynamic by default, and you opt in explicitly with `cacheLife` and `cacheTag`.
:::

I once answered "How does caching work in Next.js?" badly in an interview. I knew the API names and had read the docs several times, but out loud I wandered from `staleTimes` to `unstable_cache` and never gave the basic answer.

So this post goes from simple to deep. Each section starts with a one-line definition, an example, and when to use it. Pick **TL;DR** above for a quick review, or **Advanced** for the deeper parts.

## The 30-second explanation

> Next.js has 4 cache layers. In the browser, the Router Cache remembers pages you have visited. On the server, the Full Route Cache stores rendered pages, the Data Cache stores fetch results across requests, and Request Memoization only dedupes identical fetches within one render. Since Next 15, fetch is no longer cached automatically, and Next 16 adds `"use cache"` so you choose explicitly what gets cached.

The easiest way to remember it is to follow one request from the browser to the database:

```mermaid
flowchart TD
  B[Browser: Router Cache] -->|miss, ask the server| R[Server: Full Route Cache]
  R -->|dynamic page or miss, render| M[During render: Request Memoization]
  M -->|first call in this render| D[Server: Data Cache]
  D -->|miss or expired| S[API, database, CMS]
```

| Layer | What it stores | Where | How long |
| --- | --- | --- | --- |
| Request Memoization | GET fetch results, functions wrapped in `React.cache` | Server | One render |
| Data Cache | Fetch results | Server | Across requests, even deploys |
| Full Route Cache | HTML + RSC payload of static routes | Server | Until the next deploy or revalidation |
| Router Cache | RSC payload | Browser | Until a reload |

One note before going further: there are three eras. Next 13–14 cached by default. Next 15 kept the 4 layers but turned the defaults off. Next 16 adds the Cache Components model with `"use cache"`. In an interview, I say which version I am talking about.

## Request Memoization: dedupe fetches in one render

**One line:** within one render, the same fetch (same URL, same options) called several times only runs once.

Example: the layout, the header and the page all need the current user. Each component calls `getUser()` where it needs it, instead of fetching at the top and passing props down three levels. Only one request goes out.

For code that does not use fetch (Prisma, an SDK), wrap it in `React.cache`:

```ts
import { cache } from "react";

export const getUser = cache(async (id: string) => {
  return db.user.findUnique({ where: { id } });
});
// getUser("1") in layout, header and page: 1 query per request.
```

**Use it when** several components need the same data. **Don't rely on it** across requests: it forgets everything once the render ends. It also only covers GET requests in the React tree, not Route Handlers.

## Data Cache: fetch results shared by everyone

**One line:** a server-side store for fetch results, shared by every user and request, and kept across deploys.

Example: a list of 34 provinces from a CMS. Fetch it once, cache it for a day, and ten thousand visitors never hit the CMS again.

```ts
// Next 15: NOT cached by default, you have to ask for it
await fetch(url, { cache: "force-cache" }); // cache until revalidated
await fetch(url, { next: { revalidate: 3600 } }); // refresh after 1 hour
await fetch(url, { next: { tags: ["provinces"] } }); // tag it for on-demand purge
await fetch(url, { cache: "no-store" }); // always hit the source
```

**Use it for** shared, slow-changing data: categories, posts, config. **Skip it for** per-user data or anything that must always be fresh, such as a balance or a cart.

If someone asks how memoization differs from the Data Cache, my one-line answer: memoization lives for one render, the Data Cache lives across requests.

## Full Route Cache: whole pages built ahead

**One line:** static pages are rendered at build time, and Next stores the HTML and RSC payload and serves that copy to everyone.

Example: an about page or a blog post. Build once, serve it almost like a static file.

Whether a page is static or dynamic depends on **what the page uses**. Call `cookies()`, `headers()` or read `searchParams` and the route becomes dynamic and skips the Full Route Cache. To force it, use `export const dynamic = "force-dynamic"`.

This is the source of a very familiar bug: `next dev` shows fresh data, production shows stale data. Dev renders on every request, the production build has a Full Route Cache. To test real caching behavior, run `next build && next start`, and read the `next build` output to see which routes are static and which are dynamic.

## Router Cache: visited pages live in the browser

**One line:** an in-browser store of visited and prefetched pages, so navigation and the Back button feel instant.

Example: when a `<Link>` enters the viewport, Next prefetches the target page. Clicking it shows the page right away, with no wait for the server.

This layer runs on its own. What you need to know is how to clear it, because it is behind most "I saved it but the screen still shows the old data" bugs:

- Call `revalidatePath`, `revalidateTag` (or `updateTag` in Next 16) **inside a Server Action**.
- Call `router.refresh()` on the client.
- Set or delete a cookie inside a Server Action.

Calling `revalidatePath` from a Route Handler clears the server caches, but it does not immediately clear the Router Cache of an open browser tab, because a Route Handler is not tied to any navigation.

## Revalidation: on a timer or on an event

**One line:** revalidation tells Next to throw the cached copy away. Either on a schedule, or right when someone changes the data.

Example: a gold price ticker refreshes every 60 seconds. A blog post refreshes when the CMS publish webhook calls `revalidateTag("posts")`.

```ts
// Time-based: the whole route, or a single fetch
export const revalidate = 60;
await fetch(url, { next: { revalidate: 60, tags: ["posts"] } });
```

```ts
// On demand: in a Server Action
"use server";
import { revalidatePath, revalidateTag } from "next/cache";

export async function createPost(data: FormData) {
  await db.post.create({ data: { title: String(data.get("title")) } });
  revalidateTag("posts", "max"); // Next 16. In Next 15: revalidateTag("posts")
  // or revalidatePath("/posts")
}
```

Time-based revalidation is stale-while-revalidate: after expiry, the first request still gets the old copy while Next refreshes in the background, and later requests get the new one.

`revalidatePath` purges by **path**, `revalidateTag` purges by **data**. I prefer tags. A post can appear on the home page, a category page and its own page. Tag it `post-123` and one call refreshes all three, with no list of paths to keep in sync.

## What changed in Next 15

Next 14 cached too much by default, and developers kept seeing stale data without knowing why. Next 15 flipped the defaults:

| Thing | Next 14 | Next 15 |
| --- | --- | --- |
| `fetch()` with no options | Cached | Not cached |
| GET Route Handler | Cached | Not cached |
| Dynamic pages in the Router Cache | Kept 30 seconds | Kept 0 seconds |

A follow-up question that catches people: an uncached fetch **does not** make the page dynamic. If the page uses no dynamic APIs, Next 15 still prerenders it at build time and the result sits in the Full Route Cache. To make a page always dynamic, use `cookies()`, `headers()`, `connection()` or `dynamic = "force-dynamic"`.

## Next 16: `"use cache"`, `cacheLife`, `cacheTag`

**One line:** put `"use cache"` at the top of a function or component and Next remembers its result. `cacheLife` says for how long, `cacheTag` labels it for purging.

Enable it in `next.config.ts`:

```ts
const nextConfig = {
  cacheComponents: true,
};

export default nextConfig;
```

This flag replaces the old `experimental.dynamicIO` and `experimental.ppr`. `"use cache"` has been stable since Next 16.0. Since 16.4, `create-next-app` turns it on, and the docs say it becomes the default in Next 17.

Once enabled, the mental model flips: **everything is dynamic by default**. Each piece of data has two options: cache it with `"use cache"`, or wrap it in `<Suspense>` so it streams at request time. Do neither and the dev overlay reports a blocking route. The cached parts plus the Suspense fallbacks form a **static shell** that is served immediately, and the rest streams in. That is Partial Prerendering.

```tsx
import { Suspense } from "react";
import { cacheLife, cacheTag } from "next/cache";

async function PostList({ category }: { category: string }) {
  "use cache";
  cacheLife("hours");
  cacheTag("posts", `posts-${category}`);
  const posts = await getPosts(category);
  return <ul>{posts.map((p) => <li key={p.id}>{p.title}</li>)}</ul>;
}

export default function Home() {
  return (
    <>
      <PostList category="news" /> {/* part of the static shell */}
      <Suspense fallback={<CartSkeleton />}>
        <Cart /> {/* reads cookies(), streams at request time */}
      </Suspense>
    </>
  );
}
```

`"use cache"` can go in three places: the top of an async function, the top of a component, or the first line of a whole file (page, layout).

**Use it** to cache anything: a database query, a component, a whole page. Fetch is no longer the only thing you can cache. **Skip it** when the function needs `cookies()` or `headers()`. Read them outside and pass the values in as arguments, or leave that part dynamic.

The reason cookies are banned inside is simple: a cached result is shared between users. Reading a cookie inside could serve one person's data to someone else.

### Purging in Next 16: which function

| Function | Where | Behavior |
| --- | --- | --- |
| `updateTag(tag)` | Server Actions only | Expires immediately. The person who made the change sees it right away |
| `revalidateTag(tag, "max")` | Server Actions, Route Handlers | Serves the old copy first, refreshes in the background |
| `revalidatePath(path)` | Server Actions, Route Handlers | Purges by path |
| `refresh()` | Server Actions only | Reloads only uncached data, leaves the cache alone |

My one-line rule: if the person who just edited must see it now, use `updateTag`. If other people can see it a few seconds late, use `revalidateTag(tag, "max")`. The single-argument `revalidateTag(tag)` is deprecated in Next 16. It still works and behaves like an immediate expiry.

:::advanced
### What goes into the cache key

A `"use cache"` key is made of the build ID, the function ID (a hash of its location and signature), **the arguments** (props, for components), and any closure variables the function reads. So arguments must be serializable: strings, numbers, plain objects, arrays, `Date`, `Map`, `Set`. Class instances, `Symbol` and `URL` are not allowed. Functions and `children` can only be passed through, not read inside.

A practical consequence for multi-tenant apps: pass `tenantId` as an argument and each tenant gets its own cache entry. On a previous project, Contentful content was filtered by a `tenantId` field. If the data function had read the tenant from a global instead of an argument, the tenant would not be in the key, and the cache could serve one tenant's content to another. Tags should carry the tenant too: `` cacheTag(`tenant-${id}-posts`) `` lets you purge one tenant at a time.

### `cacheLife` profiles

Each profile has 3 numbers. `stale` is how long the browser reuses a result without asking the server. `revalidate` is when the server refreshes in the background. `expire` is the point after which a request has to wait for fresh data.

| Profile | stale | revalidate | expire |
| --- | --- | --- | --- |
| `default` | 5 min | 15 min | never |
| `seconds` | 30 s | 1 s | 1 min |
| `minutes` | 5 min | 1 min | 1 h |
| `hours` | 5 min | 1 h | 1 day |
| `days` | 5 min | 1 day | 1 week |
| `weeks` | 5 min | 1 week | 30 days |
| `max` | 5 min | 30 days | 1 year |

Without a `cacheLife` call you get `default`, but the docs recommend always setting one. You can pass an object, `cacheLife({ stale: 3600, revalidate: 900, expire: 86400 })` (seconds), or define custom profiles in `next.config`. `expire` must be greater than `revalidate`. Very short lifetimes (like `seconds`) count as dynamic and need a `<Suspense>` boundary.

### `"use cache: remote"` and `"use cache: private"`

Plain `"use cache"` stores entries in an in-memory LRU on the server. Self-hosted, entries survive across requests. On serverless, each instance has its own memory, so entries usually don't last.

`"use cache: remote"` stores entries in a durable shared cache such as Redis or a KV store provided by the platform. It costs a network round trip, but every instance reads the same entries.

`"use cache: private"` allows `cookies()` and `headers()` inside. Nothing is stored on the server; only the browser keeps the result for the `stale` time. Use it when moving the cookie read outside is really impractical. I still try to move it out first.

### From the old model to Cache Components

| Old model | Cache Components |
| --- | --- |
| `cache: "force-cache"`, `unstable_cache` | `"use cache"` |
| `export const revalidate = 60` | `cacheLife(...)` |
| `next: { tags: [...] }` | `cacheTag(...)` |
| `dynamic = "force-dynamic"` | Not needed, dynamic is the default. Wrap in `<Suspense>` |
| `dynamic = "force-static"` | `"use cache"` on the page or layout |
| `experimental.staleTimes` | The `stale` value in `cacheLife` |

The docs have a dedicated "Migrating to Cache Components" guide for moving these route segment configs over.
:::

:::advanced
### Statements that cost points

- "Next 15 doesn't cache anything anymore." Wrong: Next 15 removed caching **by default**. The 4 layers are still there and static pages are still prerendered.
- "Request Memoization is shared between users." Wrong: it lives for one render.
- "The Router Cache is on the server." Wrong: it lives in browser memory.
- "Just add `"use cache"`." Incomplete: you also need `cacheComponents: true`.

### Should an admin site cache?

Mostly no. An admin panel needs correct data filtered by each user's permissions, so I keep it dynamic: transaction tables, user lists, reports. I only cache slow-changing reference data such as categories, config and country lists, tag it, and call `updateTag` when someone edits it on the settings page. Permission-scoped data never goes into a shared cache.

### When unsure, ask 3 questions

Who does this data belong to, everyone or one user? How often does it change? Who needs to see a change immediately? From those answers, pick one: no cache, time-based cache, or cache plus tag purge. Interviewers usually care more about this reasoning than about exact API names.
:::

## If someone asks "How does caching work in Next.js?"

> Next.js has 4 cache layers. Request Memoization dedupes fetches within one render. The Data Cache keeps fetch results across requests. The Full Route Cache stores static pages from build time. The Router Cache lives in the browser and keeps visited pages. To refresh data you revalidate on a timer, or on an event with `revalidateTag` or `revalidatePath` in a Server Action. Next 15 turned caching off by default, and Next 16 adds `"use cache"` with `cacheLife` and `cacheTag` so you choose explicitly what gets cached. I cache shared, slow-changing data with tags, and keep per-user data dynamic.

That is about 30–40 seconds out loud. If the interviewer wants more, that is the moment for `updateTag`, `cacheLife` or Partial Prerendering.

Sources I checked: [Caching in Next.js 15](https://nextjs.org/docs/15/app/guides/caching), Next 16's [Caching](https://nextjs.org/docs/app/getting-started/caching) and [Revalidating](https://nextjs.org/docs/app/getting-started/revalidating), [`use cache`](https://nextjs.org/docs/app/api-reference/directives/use-cache), [`cacheLife`](https://nextjs.org/docs/app/api-reference/functions/cacheLife), [`revalidateTag`](https://nextjs.org/docs/app/api-reference/functions/revalidateTag) and the [Next.js 16](https://nextjs.org/blog/next-16) announcement.
