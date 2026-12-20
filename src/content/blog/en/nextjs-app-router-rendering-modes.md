---
title: "Rendering in Next.js App Router: Static, Dynamic, Streaming and PPR"
seoTitle: "Next.js App Router Rendering: SSG, SSR, ISR, Streaming, PPR"
description: "How Static Rendering, Dynamic Rendering, ISR, Suspense Streaming and Partial Prerendering (PPR) work in Next.js 15–16, with a decision table and production pitfalls."
pubDate: 2026-12-15T08:00:00+07:00
category: nextjs
tags: [nextjs, react, rendering, performance, interview]
draft: false
---

:::tldr
- **Static Rendering (SSG)** builds HTML and RSC payload at build time. Every visitor gets the same copy with very low TTFB.
- **ISR** keeps static speed while refreshing pages in the background on a schedule (`revalidate` / `cacheLife`) or by tag (`revalidateTag`).
- **Dynamic Rendering (SSR)** runs on the server for each request, which fits per-user or rapidly changing data.
- **Streaming with `<Suspense>`** sends ready HTML to the browser first and streams slow sections later instead of blocking the whole response.
- **Partial Prerendering (PPR)** in Next.js 16 (enabled via `cacheComponents: true`) combines cached components into a static shell and streams dynamic holes wrapped in `<Suspense>`.
- Practical rule to watch out for: reading `cookies()`, `headers()`, `searchParams` or `connection()` in one component without a `<Suspense>` boundary switches the entire route to Dynamic Rendering.
:::

When we migrated 9 regional healthcare sites (including HelloBacsi and HelloSehat) from WordPress to Next.js SSR, page load times dropped from 4–5 seconds to under 2 seconds across 30M+ monthly page views. Later, building the Saladin insurance platform for 2M+ customers brought up the same recurring trade-off: which screens should be prerendered for speed, and which ones must render dynamically per session? Picking the wrong mode hurts right away. TTFB spikes while waiting on slow queries, or visitors see stale data.

This post walks through how Next.js App Router rendering modes work in Next.js 15–16: Static, ISR, Dynamic, Streaming and Partial Prerendering. Use **TL;DR** above for a quick scan, or switch to **Advanced** for production checks and performance pitfalls.

## Four rendering modes along one request path

> In Next.js App Router, each route decides when to produce HTML based on the data it reads. Static Rendering builds pages ahead of time. ISR serves static output and refreshes it in the background by timer or tag. Dynamic Rendering runs on the server per request. Streaming uses `<Suspense>` to flush ready markup early and stream slow sections afterward. In Next.js 16, Partial Prerendering combines a build-time static shell with streamed dynamic holes in the same route.

Following a single request makes the differences easy to see:

```mermaid
flowchart TD
  Req[Request hits route] --> Mode{Route rendering mode}
  Mode -->|Static| Static[HTML + RSC built at build time]
  Mode -->|ISR| ISR[Serve static copy, revalidate in background]
  Mode -->|Dynamic| Dyn[Render on server per request]
  Mode -->|PPR| Shell[Send Static Shell immediately]
  Shell --> Stream[Stream Suspense holes at request time]
```

| Mode | When it renders | TTFB | Data freshness | Example screens |
| --- | --- | --- | --- | --- |
| Static Rendering (SSG) | Build time | Very low (CDN / cache) | Fixed until next deploy | About pages, legal pages, rarely edited posts |
| ISR | Build time + background refresh | Very low | Fresh on timer or webhook | News articles, product pages, CMS landing pages |
| Dynamic Rendering (SSR) | Every request | Higher (waits for server + DB) | Always fresh per request | Filtered search pages, account pages, checkout |
| Streaming SSR | Every request (incremental) | Low for initial shell | Always fresh per request | Multi-widget dashboards, detail pages with slow recommendations |
| Partial Prerendering (PPR) | Shell at build + holes at request | Very low for static shell | Static shared frame, fresh dynamic holes | Product or insurance pages with a per-user cart |

## Static Rendering and ISR: from build time to background refresh

In the old Pages Router, you exported `getStaticProps` to opt into static generation. App Router flips that ergonomics: a route is prerendered at build time automatically as long as it does not touch request-bound APIs.

For dynamic segments like `/plans/[slug]`, export `generateStaticParams` so Next.js knows which paths to prerender. When content updates occasionally (such as pricing or CMS copy), add ISR so the server returns the cached page immediately and regenerates a fresh version in the background (stale-while-revalidate).

```tsx
// app/plans/[slug]/page.tsx (Next.js 15 with revalidate)
export const revalidate = 3600; // background refresh after 1 hour

export async function generateStaticParams() {
  const plans = await getAllPlanSlugs();
  return plans.map((slug) => ({ slug }));
}

export default async function PlanPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const plan = await getPlan(slug);
  return <PlanDetail plan={plan} />;
}
```

In Next.js 16 with `cacheComponents: true`, you replace `export const revalidate` with the `"use cache"` directive and `cacheLife`:

```tsx
import { cacheLife, cacheTag } from "next/cache";

async function getPlan(slug: string) {
  "use cache";
  cacheLife("hours");
  cacheTag("plans", `plan-${slug}`);
  return db.plan.findUnique({ where: { slug } });
}
```

Use Static Rendering or ISR for blog posts, campaign landing pages, and catalog pages that change slowly. Skip it for permission-gated dashboards, shopping carts, or high-cardinality search filters. One Next.js 15+ detail worth remembering: `params` is now a `Promise`, so remember to `await params`.

## Dynamic Rendering and the APIs that quietly enable SSR

Sometimes a route you expected to be static ends up running on the server for every visit. The culprit is usually a Dynamic API. If any Server Component in the route tree calls one of these APIs without isolating it behind `<Suspense>` under PPR, Next.js opts the whole route into Dynamic Rendering:

- `cookies()`: reads cookies from the incoming request.
- `headers()`: reads HTTP headers such as `User-Agent`, `Accept-Language`, or `x-forwarded-for`.
- `searchParams` (prop on `page.tsx`): reads query parameters like `?page=2&sort=price`.
- `connection()`: added in Next.js 15 (replacing `unstable_noStore`) to explicitly tell Next.js to wait for an incoming request before rendering.
- `draftMode()`: checks whether CMS preview mode is active.

A breaking change in Next.js 15 that trips up upgrades from 14: all Dynamic APIs are now asynchronous. You must write `await cookies()`, `await headers()`, and `await searchParams`.

```tsx
// app/layout.tsx: common mistake that turns the whole site dynamic
import { headers } from "next/headers";

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const headerList = await headers(); // Calling this in Root Layout forces every child route to Dynamic
  const locale = headerList.get("x-locale") ?? "en";

  return (
    <html lang={locale}>
      <body>{children}</body>
    </html>
  );
}
```

Calling `await headers()` in Root Layout comes up often in code reviews. One small header lookup at the top turns every blog post and landing page underneath into a dynamic server render. For locale or tenant routing, encoding it in a route segment (`/[locale]/...`) via middleware usually keeps static pages intact.

## Streaming with `<Suspense>` and `loading.tsx`

Dynamic Rendering guarantees fresh data, with one classic downside: the whole page waits for the slowest query. Suppose a product page fetches plan details in 50ms, while personalized recommendations or live inventory take 600ms. With blocking SSR, the browser stares at a blank screen for 650ms before the first byte of HTML arrives.

Streaming SSR removes that bottleneck. The server flushes the ready HTML and fallback skeletons immediately. Once the 600ms query finishes, the server streams the remaining HTML chunk over the same HTTP connection and React swaps it into place.

```mermaid
sequenceDiagram
  participant B as Browser
  participant S as Next.js Server
  participant DB as Database / API

  Note over B,DB: Blocking Dynamic SSR
  B->>S: GET /plans/123
  S->>DB: Fetch plan summary (50ms)
  S->>DB: Fetch recommendations (600ms)
  DB-->>S: Both queries finish (650ms)
  S-->>B: Send full HTML (TTFB ~650ms)

  Note over B,DB: Streaming SSR with Suspense
  B->>S: GET /plans/123
  S->>DB: Fetch plan summary (50ms)
  DB-->>S: Plan summary ready
  S-->>B: Flush main HTML + fallback (TTFB ~50ms)
  S->>DB: Fetch recommendations (600ms)
  DB-->>S: Recommendations ready
  S-->>B: Stream HTML chunk replacing fallback
```

You have two ways to stream in App Router. Add a `loading.tsx` file next to `page.tsx` to wrap the entire route segment in `<Suspense>`, or wrap only the slow component so the main content renders right away:

```tsx
import { Suspense } from "react";

async function Recommendations({ planId }: { planId: string }) {
  const items = await getPersonalizedPlans(planId); // slow query ~600ms
  return (
    <ul>
      {items.map((item) => (
        <li key={item.id}>{item.name}</li>
      ))}
    </ul>
  );
}

export default async function PlanDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const plan = await getPlanSummary(id); // fast query ~50ms

  return (
    <main>
      <h1>{plan.title}</h1>
      <p>{plan.coverage}</p>

      <Suspense fallback={<p>Loading recommendations...</p>}>
        <Recommendations planId={id} />
      </Suspense>
    </main>
  );
}
```

Visitors can read the headline and coverage summary right away while recommendations stream in below. Make sure the slow `await` lives inside the suspended child component. Putting `await getPersonalizedPlans(id)` in `PlanDetailPage` blocks the parent before `<Suspense>` even renders.

## Partial Prerendering (PPR) and `cacheComponents: true` in Next.js 16

Previously, a route was all-or-nothing: either completely static or completely dynamic. Real product pages rarely fit that split. An insurance or e-commerce detail page is 90% identical for everyone (plan title, coverage table, FAQ), while the top-right header shows a cart badge and login state read from cookies.

Partial Prerendering (PPR) splits a single route into a **static shell** and **dynamic holes**. In Next.js 16, you enable it with `cacheComponents: true` in `next.config.ts` (I covered `"use cache"`, `cacheLife` and `cacheTag` in detail in [Caching in Next.js](/en/blog/nextjs-caching/)).

With `cacheComponents: true` enabled:
- Components or data functions marked with `"use cache"` are prerendered at build time into the static shell.
- Components that read `cookies()`, `headers()`, or live per-request data sit inside `<Suspense>`. Their fallbacks go into the static shell, and their real output streams at request time.

```tsx
import { Suspense } from "react";
import { cookies } from "next/headers";
import { cacheLife } from "next/cache";

async function PlanBenefits({ slug }: { slug: string }) {
  "use cache";
  cacheLife("hours");
  const plan = await getPlanBySlug(slug);
  return (
    <section>
      <h1>{plan.name}</h1>
      <p>{plan.summary}</p>
    </section>
  );
}

async function UserCartBadge() {
  const cookieStore = await cookies();
  const sessionId = cookieStore.get("session_id")?.value;
  const count = sessionId ? await getCartCount(sessionId) : 0;
  return <span>Cart ({count})</span>;
}

export default async function PlanPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  return (
    <main>
      <header>
        <Suspense fallback={<span>Cart (...)</span>}>
          <UserCartBadge />
        </Suspense>
      </header>
      <PlanBenefits slug={slug} />
    </main>
  );
}
```

When a visitor clicks a link, the CDN or server returns the static shell (`PlanBenefits` plus `Cart (...)`) with static-like TTFB. Moments later, `UserCartBadge` reads the session cookie and streams the real count into place. Shared content stays fast while user-specific UI stays fresh.

:::advanced
### Reading `next build` output to verify routes

Never judge rendering behavior from `next dev`. Dev mode re-renders on every request for hot reload, hiding accidental dynamic routes and stale caches. Always verify with `next build && next start` and inspect the route table printed at the end of the build:

```text
Route (app)                  Size
┌ ○ /                        5.2 kB
├ ◐ /plans/[slug]            8.4 kB
└ ƒ /checkout                12.1 kB
```

Three symbols matter here:
- `○` (**Static**): fully prerendered at build time as HTML + RSC payload.
- `◐` (**Partial Prerender**): static shell built ahead of time with one or more dynamic holes streamed at request time.
- `ƒ` (**Dynamic**): server-rendered on demand for every request.

If a blog post or marketing page shows `ƒ` instead of `○` or `◐`, trace up through parent `layout.tsx` files for an unguarded `headers()` or `cookies()` call, or a dynamic component missing a `<Suspense>` boundary.

### Production costs and performance pitfalls

Streaming and PPR improve TTFB noticeably, yet a few common mistakes still drag performance down.

First, **request waterfalls** from nested `<Suspense>` boundaries. If outer component A awaits a query before rendering inner `<Suspense>` component B, B's query only starts after A finishes. When two data sources are independent, place their `<Suspense>` boundaries side by side or kick off both promises in parallel before awaiting.

Second, **RSC payload** bloat. Server Components serialize their output and props sent across the `"use client"` boundary. Passing a full database row or CMS entry packed with unused metadata straight into a Client Component inflates both HTML and streamed payloads. Pick only the fields the UI actually renders before passing them to client props.

Third, for public Dynamic routes that do not depend on user cookies (such as a public search or filter page), you can pair Dynamic Rendering with CDN cache headers like `Cache-Control: public, s-maxage=60, stale-while-revalidate=300` on Cloudflare or another edge CDN to protect your origin server. Never send `public` cache headers on responses that read personal cookies.
:::

## Picking a rendering mode in 30 seconds

> I pick a rendering mode by data freshness and scope. Shared content that changes slowly gets Static Rendering or ISR. Per-user or real-time data gets Dynamic Rendering, with slow queries isolated inside `<Suspense>` so the initial HTML streams fast. In Next.js 16, I turn on `cacheComponents: true` for Partial Prerendering: shared sections get `"use cache"` into the static shell, while components reading `cookies()` or `headers()` live inside `<Suspense>` and stream at request time. Before shipping, I check `next build` output to confirm every route shows the expected `○`, `◐` or `ƒ` symbol.

Spoken aloud, that takes about 30–40 seconds. It works well in interviews and doubles as a quick checklist whenever you add a new route.

Official Next.js references: [Partial Prerendering](https://nextjs.org/docs/app/getting-started/partial-prerendering), [`cacheComponents`](https://nextjs.org/docs/app/api-reference/config/next-config-js/cacheComponents), and [Incremental Static Regeneration (ISR)](https://nextjs.org/docs/app/guides/incremental-static-regeneration).
