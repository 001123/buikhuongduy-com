---
title: "Configuring Cloudflare Cache Rules for Next.js: Setup, Caveats and Best Practices"
seoTitle: "Cloudflare Cache Rules for Next.js: Setup and Best Practices"
description: "A practical guide to Cloudflare Cache Rules for self-hosted Next.js App Router apps: rule ordering, honoring origin Cache-Control, caching /_next/image with Vary, preventing RSC cache poisoning, syncing on-demand revalidation, and verifying with curl."
pubDate: 2026-12-21T09:00:00+07:00
category: nextjs
tags: [nextjs, cloudflare, caching, cdn, performance]
draft: false
---

:::tldr
- **Cloudflare skips HTML and `/_next/image` by default.** It caches by static file extension (`.js`, `.css`, `.png`, `.woff2`, etc.), so static/ISR HTML pages and Next.js optimized images return `cf-cache-status: DYNAMIC` until you add Cache Rules.
- **Cache Rules order is the opposite of legacy Page Rules:** rules stack, and for conflicting actions (`Eligible for cache` vs. `Bypass cache`), **the last matching rule wins**. Put cache-enabling rules at the top and `Bypass` safety nets (API, RSC, auth cookies, Draft Mode) at the bottom.
- **Never force an Edge TTL override on HTML.** Pick `Use cache-control header if present, bypass cache if not` so Cloudflare honors `s-maxage` on static/ISR pages and skips `private, no-store` on dynamic routes.
- **Protect RSC Flight payloads from cache poisoning:** keep the `_rsc` query parameter in the cache key, and bypass cache for requests carrying `RSC: 1`, `Next-Router-Prefetch`, `Next-Action`, or `Accept: text/x-component`.
- **Caching `/_next/image` requires `Vary: Accept`:** without separating cached entries by `Accept`, Cloudflare can serve an AVIF binary to a client that only understands JPEG or PNG.
- **`revalidateTag` and `revalidatePath` only clear Next.js server caches.** They do not purge Cloudflare's edge cache. Pair short `s-maxage` + `stale-while-revalidate` or call Cloudflare's Purge Cache API right after revalidating.
:::

When you self-host a Next.js app (on a VPS, Docker, Kubernetes, or EC2) behind Cloudflare's orange-cloud proxy, one of two things usually happens.

First case: you flip the proxy on, check DevTools, and see `cf-cache-status: DYNAMIC` on every static HTML page and every `/_next/image` request. Traffic still hits your Node.js server as if no CDN existed.

Second case is much worse: you create a "Cache Everything" rule with a 1-hour Edge TTL override across the whole domain. Pages load fast until users click a link and see raw text like `1:"$Sreact.fragment"...` (an RSC Flight payload), or logged-in user A receives user B's HTML.

This post documents the Cache Rules setup I use in front of Next.js App Router, the production traps to avoid, and the `curl` checks I run to verify every rule. If you want a refresher on Next.js's own four internal cache layers first, see [Caching in Next.js](/en/blog/nextjs-caching/).

## Scope: when should you configure Cloudflare Cache Rules yourself?

This guide targets **self-hosted Next.js** (Node.js server, containers on ECS/Kubernetes, or a VM) sitting behind Cloudflare proxy.

If you deploy on **Vercel**, Vercel's Edge Network already handles HTML caching, ISR, `revalidateTag`, and RSC variants natively. Putting Cloudflare proxy with HTML Cache Rules in front introduces double caching, making revalidation and cache purges painful to debug.

If you run Next.js on Cloudflare Workers through **OpenNext (`@opennextjs/cloudflare`)**, the adapter manages caching directly using R2/KV and the Workers Cache API. Adding manual HTML "Cache Everything" rules in the Cloudflare dashboard tends to fight the adapter.

## What Cloudflare does with Next.js traffic by default

One rule explains most surprises: **Cloudflare caches by URL file extension by default**, regardless of `Content-Type`. HTML routes have no extension. Neither do JSON API endpoints or `/_next/image`. All of them pass straight to your Next.js origin.

Here is how a request flows through Cloudflare in front of Next.js:

```mermaid
flowchart TD
  Client["Browser"] --> CF["Cloudflare Edge (Cache Rules)"]
  CF -->|"HIT"| Client
  CF -->|"MISS / BYPASS / DYNAMIC"| Next["Next.js Server (Origin)"]
  Next -->|"Full Route Cache / Data Cache"| Next
  Next -->|"HTML / RSC / Asset + Cache-Control"| CF
```

The table below shows the default `Cache-Control` headers Next.js 15–16 emits and what Cloudflare does before you add any Cache Rules:

| Path / Route type | Default Next.js `Cache-Control` | Default Cloudflare behavior |
| --- | --- | --- |
| `/_next/static/*` | `public, max-age=31536000, immutable` | Cached (matches `.js`, `.css`, `.woff2`, etc.) |
| `/_next/image?url=...` | `public, max-age=<minimumCacheTTL>` | Not cached (`DYNAMIC`), no file extension in path |
| Files in `/public/*` | `public, max-age=0, must-revalidate` | Extension-matched, origin forces revalidation |
| Static pages (SSG) | `s-maxage=31536000` | Not cached (`DYNAMIC`) |
| ISR pages (`revalidate` / `cacheLife`) | `s-maxage=<revalidate>, stale-while-revalidate=<...>` | Not cached (`DYNAMIC`) |
| Dynamic pages (SSR) | `private, no-cache, no-store, max-age=0, must-revalidate` | Not cached (`DYNAMIC`) |
| RSC Flight requests (`RSC: 1`, `?_rsc=...`) | Same as route plus `Vary: rsc, ...` | Not cached (`DYNAMIC`) |
| `/api/*` (Route Handlers) | Controlled by your code (uncached by default since Next 15) | Not cached (`DYNAMIC`) |

Two gaps jump out immediately for self-hosted apps: `/_next/image` misses the edge cache and burns Node.js CPU resizing the same images repeatedly, and Static/ISR pages already send valid `s-maxage` headers that Cloudflare ignores because there is no file extension.

## Cache Rules ordering: the last matching rule wins

Before creating rules in the Cloudflare Dashboard (**Caching > Cache Rules**), keep one detail straight if you used legacy Page Rules in the past.

Page Rules stopped at the first match. **Cache Rules work the other way around:**

- Rules are **stackable**: every matching rule runs in order from top to bottom.
- When two rules set conflicting values for the same setting (such as `Eligible for cache` vs. `Bypass cache`), **the last matching rule wins**.

If you put "Bypass `/api/*`" at position #1 and a broad "Cache HTML" rule at position #2 whose expression accidentally matches `/api/*`, rule #2 overwrites the bypass and caches your API.

Always order rules this way: **cache-enabling rules at the top, Bypass rules at the bottom as the final safety net.**

## Five practical Cache Rules for Next.js

Here are five rules in exact top-to-bottom order (Rule 1 through Rule 5). Each expression can be pasted directly into **Edit expression** in the Cloudflare Dashboard.

### Rule 1: Static build assets (`/_next/static/*`)

Every JS, CSS, font, and statically imported asset under `/_next/static/` has a content hash in its filename. Change the file, get a new URL.

- **Expression:**
  ```text
  starts_with(http.request.uri.path, "/_next/static/")
  ```
- **Cache eligibility:** `Eligible for cache`
- **Edge TTL:** `Use cache-control header if present, use default Cloudflare caching behavior if not` (Next.js already sends `max-age=31536000, immutable`)
- **Browser TTL:** `Respect origin`

Cloudflare already caches common `.js` and `.css` extensions, yet having an explicit rule for `/_next/static/` ensures build artifacts with non-default extensions (`.json`, `.wasm`, media chunks) stay cached at the edge and inherit the exact `immutable` header from Next.js.

### Rule 2: Next.js Image Optimization (`/_next/image`)

This rule usually yields the biggest immediate CPU drop on a self-hosted Next.js server.

- **Expression:**
  ```text
  starts_with(http.request.uri.path, "/_next/image")
  ```
- **Cache eligibility:** `Eligible for cache`
- **Edge TTL:** `Use cache-control header if present, bypass cache if not` (honors `images.minimumCacheTTL` in `next.config.ts`, which you should bump to at least `86400` or `2592000` for stable images)
- **Browser TTL:** `Respect origin`

**Mandatory `Vary: Accept` caveat:** Next.js converts images to AVIF or WebP based on the browser's `Accept` header and emits `Vary: Accept`. If you flip `Eligible for cache` on without handling `Vary`, the first Chrome visitor populates the edge cache with an AVIF binary, and the next visitor on an older browser or image crawler requesting JPEG/PNG receives broken AVIF bytes.

Cloudflare now supports **`Vary` configuration directly inside Cache Rules** on all plans (Free through Enterprise). For `/_next/image`, configure `vary` to normalize `accept` against an explicit media type allowlist (`image/avif`, `image/webp`, `image/jpeg`, `image/png`) so formats stay isolated without tanking your Cache Hit Ratio. On Pro plans and above, using a custom image loader backed by Cloudflare Images is another clean way to take resizing off your Node.js server entirely.

### Rule 3: Public HTML pages (Static and ISR)

Enable HTML caching only on routes that are genuinely public (for example `/`, `/blog/*`, `/products/*`, `/docs/*`), and let Next.js remain the source of truth for what is cacheable via `Cache-Control`.

- **Expression (safe allowlist example):**
  ```text
  (http.request.uri.path eq "/"
    or starts_with(http.request.uri.path, "/blog/")
    or starts_with(http.request.uri.path, "/products/"))
  ```
- **Cache eligibility:** `Eligible for cache`
- **Edge TTL:** **`Use cache-control header if present, bypass cache if not`** (`bypass_by_default`)
- **Browser TTL:** `Respect origin`

That Edge TTL option is the single most important setting in this entire setup:

- Static and ISR routes emit `Cache-Control: s-maxage=3600, stale-while-revalidate=...`. Cloudflare caches them for 3600 seconds.
- Dynamic routes (anything reading `cookies()`, `headers()`, `connection()`, or `force-dynamic`) emit `Cache-Control: private, no-cache, no-store, max-age=0, must-revalidate`. Cloudflare sees `private`/`no-store` and skips caching automatically.
- Any response missing a `Cache-Control` header bypasses the cache safely instead of falling back to a guessed TTL.

**Never pick** `Ignore cache-control header and use this TTL` (and never configure a `Status Code TTL` for HTTP 200) on HTML routes. Both options override and discard `Cache-Control: private, no-store`, which is how authenticated user HTML leaks across sessions.

### Rule 4: Bypass RSC Flight payloads, Prefetch, and Server Actions

This is the App Router pitfall that catches teams coming from Pages Router or traditional SSR stacks.

In App Router, the exact same pathname `/blog/abc` serves two completely different formats:

- Full document load or reload: returns `text/html`.
- Client-side navigation via `<Link href="/blog/abc">`: sends `RSC: 1` (plus a `?_rsc=<hash>` query parameter) and expects `text/x-component` (an RSC Flight payload).

Next.js emits `Vary: rsc, next-router-state-tree, next-router-prefetch, next-router-segment-prefetch` to tell CDNs to keep these variants separate. If a CDN ignores `Vary` or strips query strings (`Ignore query string`), dropping `_rsc`, the variants collide (cache poisoning): full-page visitors get raw Flight text rendered in the browser, or `<Link>` transitions receive HTML and fall back to hard browser reloads.

For most self-hosted apps, the cleanest approach is to cache initial HTML documents on Cloudflare and let RSC, prefetch, and Server Action requests bypass directly to your Next.js origin (where Full Route Cache and Data Cache already serve them quickly):

- **Expression:**
  ```text
  http.request.uri.query contains "_rsc"
  or any(http.request.headers["rsc"][*] eq "1")
  or any(http.request.headers["next-router-prefetch"][*] eq "1")
  or any(http.request.headers["next-router-segment-prefetch"][*] ne "")
  or any(http.request.headers["accept"][*] contains "text/x-component")
  or any(http.request.headers["next-action"][*] ne "")
  ```
- **Cache eligibility:** `Bypass cache`

One strict rule to pair with this: **never turn on `Ignore query string`** for Next.js routes. Next.js relies on `_rsc` as a cache-busting discriminator and responds with a `307` redirect when an RSC request arrives missing or mismatching the expected `_rsc` hash.

### Rule 5: Final safety net for APIs, Auth, Draft Mode, and private routes

Place this rule **last** so it overrides every cache-enabling rule above it.

- **Expression:**
  ```text
  starts_with(http.request.uri.path, "/api/")
  or starts_with(http.request.uri.path, "/dashboard")
  or starts_with(http.request.uri.path, "/account")
  or starts_with(http.request.uri.path, "/checkout")
  or starts_with(http.request.uri.path, "/admin")
  or starts_with(http.request.uri.path, "/login")
  or http.cookie contains "__prerender_bypass"
  or http.cookie contains "__next_preview_data"
  or http.cookie contains "authjs.session-token"
  or http.cookie contains "__Secure-authjs.session-token"
  or any(http.request.headers["authorization"][*] ne "")
  ```
- **Cache eligibility:** `Bypass cache`

Swap `authjs.session-token` for whatever session cookie names your app uses (`next-auth.session-token`, `sb-access-token`, `session_id`, etc.). Matching auth cookies at the Cloudflare layer gives you defense-in-depth: even if someone forgets to call `cookies()` in a server component or misconfigures a route header, logged-in traffic never gets stored in shared edge cache.

`__prerender_bypass` and `__next_preview_data` are Next.js's Draft Mode and Preview Mode cookies. Bypassing them ensures editors previewing unpublished CMS entries always reach origin cleanly and never risk leaking draft HTML.

## Production caveats that bite later

Those five rules get you a solid baseline. Real traffic usually surfaces six more details worth knowing ahead of time.

### 1. `revalidateTag` and `revalidatePath` do not purge Cloudflare

Calling `revalidateTag("posts", "max")` or `revalidatePath("/blog")` from a CMS webhook only invalidates Next.js's internal Data Cache and Full Route Cache. Cloudflare has no idea that happened and keeps serving its cached HTML until `s-maxage` runs out.

You have two practical options:

1. **Accept short staleness (simplest):** keep Cloudflare's `s-maxage` short (60–300 seconds) with `stale-while-revalidate`. Updates propagate within a few minutes with zero purge glue code.
2. **Need near-instant updates:** call [Cloudflare's Purge Cache API](https://developers.cloudflare.com/cache/how-to/purge-cache/) right after `revalidateTag` / `revalidatePath` (Enterprise plans also support `Cache-Tag` headers to purge by tag just like Next.js's `cacheTag`).

```ts
// app/api/revalidate/route.ts
import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";

type CloudflarePurgeResponse = {
  success?: boolean;
  errors?: Array<{ code: number; message: string }>;
};

export async function POST(req: Request) {
  // Fail closed: without this check, a missing env var matches a missing secret
  const expectedSecret = process.env.REVALIDATE_SECRET;
  if (!expectedSecret) {
    return NextResponse.json(
      { error: "REVALIDATE_SECRET is not configured" },
      { status: 500 }
    );
  }

  const { path, secret } = await req.json();
  if (secret !== expectedSecret) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (typeof path !== "string" || !path.startsWith("/") || path.startsWith("//")) {
    return NextResponse.json({ error: "Invalid path" }, { status: 400 });
  }

  // 1. Invalidate Next.js origin cache first
  // (If invalidating by tag before a CDN purge, use revalidateTag(tag, { expire: 0 }))
  revalidatePath(path);

  // 2. Then purge Cloudflare's edge copy
  const url = `https://example.com${path}`;
  // fetch rejects on network errors, so turn that into null and handle it below
  const purgeRes = await fetch(
    `https://api.cloudflare.com/client/v4/zones/${process.env.CF_ZONE_ID}/purge_cache`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.CF_API_TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ files: [url] }),
    }
  ).catch(() => null);

  const purgeData = (await purgeRes
    ?.json()
    .catch(() => null)) as CloudflarePurgeResponse | null | undefined;

  if (!purgeRes?.ok || !purgeData?.success) {
    return NextResponse.json(
      {
        purged: false,
        error: "Cloudflare purge failed",
        errors: purgeData?.errors ?? [],
      },
      { status: 502 }
    );
  }

  return NextResponse.json({ purged: true, url });
}
```

Four details matter when wiring this webhook up:

- **Keep the order strict:** always call `revalidatePath` / `revalidateTag` before purging Cloudflare. Purging Cloudflare first creates a race where the next visitor fetches from origin before Next.js has invalidated its cache, refilling Cloudflare with the stale HTML.
- **Avoid `revalidateTag(tag, "max")` right before a CDN purge:** per Next.js 16's [`revalidateTag`](https://nextjs.org/docs/app/api-reference/functions/revalidateTag) docs, `"max"` uses stale-while-revalidate. The first request after the purge still receives stale HTML from origin while Next.js refreshes in the background, causing Cloudflare to cache that stale response for another full Edge TTL. In a Route Handler or webhook (where `updateTag` is unavailable), pass `revalidateTag(tag, { expire: 0 })` so the next request waits for fresh output before Cloudflare caches it.
- **Handle every way the purge can fail:** `fetch` rejects on network errors but resolves normally on 401/403/429 responses, and [Cloudflare's Purge API](https://developers.cloudflare.com/api/resources/cache/methods/purge/) only confirms acceptance when HTTP 200 comes back with `success: true` in the JSON body. Returning `502` on failure lets your CMS retry instead of silently leaving stale pages on the edge. The field is called `purged` because `revalidatePath` has already run by then, and retrying the whole webhook is safe.
- **Refuse to run without `REVALIDATE_SECRET`:** if the variable is missing on the server, a request with no `secret` compares `undefined` to `undefined` and gets through.

### 2. Separate browser and edge TTLs with `Cloudflare-CDN-Cache-Control`

If an HTML route returns `Cache-Control: public, max-age=3600`, purging Cloudflare does nothing for users whose browsers already cached that page for an hour.

Send a zero-TTL browser directive alongside a Cloudflare-specific header instead:

```http
Cache-Control: public, max-age=0, must-revalidate
Cloudflare-CDN-Cache-Control: max-age=300, stale-while-revalidate=60
```

Cloudflare prioritizes `Cloudflare-CDN-Cache-Control` over `CDN-Cache-Control` and `Cache-Control`, applies the 300-second TTL at the edge, and strips the Cloudflare-specific header before responding to the browser. Browsers revalidate on reload, so purging Cloudflare takes effect immediately.

### 3. Files in `/public` have no content hashes

Unlike `/_next/static/*`, files under `public/` (`/logo.png`, `/favicon.ico`, `/og-default.png`) keep stable URLs. Overwriting `/logo.png` and redeploying will still serve the old image if a rule pins a 30-day TTL on images. Either version filenames on updates (`/logo-v2.png`) or keep Next.js's default `max-age=0, must-revalidate` for unhashed public files.

### 4. `proxy.ts` (formerly `middleware.ts`) runs behind Cloudflare

On a Cloudflare `HIT`, the request terminates at the edge and never reaches Next.js's `proxy.ts`. Geo redirects, `Accept-Language` routing, A/B bucket assignment, or auth guards inside `proxy.ts` will be skipped completely.

Any route whose output depends on `proxy.ts` must either sit in your `Bypass cache` rule, or have simple static redirects moved up into **Cloudflare Single Redirects** (which execute before Cache Rules).

### 5. Turn off Cloudflare features that rewrite HTML or JS

React hydration expects the server-rendered DOM to match the client tree node for node. Several legacy Cloudflare speed and scrape features mutate HTML in transit:

- **Rocket Loader:** rewrites `<script>` types and defers execution order, breaking React hydration and client navigation. I ran into the same class of breakage on Astro and wrote it up in [Cloudflare Rocket Loader breaks Astro View Transitions](/en/blog/cloudflare-rocket-loader-breaks-astro-view-transitions/).
- **Email Address Obfuscation:** replaces email addresses in HTML with `<a class="__cf_email__">` tags and a decoder script. Any contact email rendered by React triggers an instant `Hydration failed` error.
- **Auto Minify (HTML):** on older zones where it is still enabled, stripping HTML comments (`<!--$-->`, `<!--/$-->`) breaks React Streaming and Suspense boundaries in App Router.

Disable all three in the Cloudflare Dashboard (**Speed > Optimization** and **Scrape Shield**).

### 6. Accidental `Set-Cookie` headers and marketing query strings (`utm_*`, `fbclid`)

Two silent performance killers that show up in Cache Analytics right after launch:

- **`Set-Cookie` on public responses:** Cloudflare skips caching any response containing a `Set-Cookie` header by default. If an analytics library or middleware attaches a tracking cookie to public blog pages, `cf-cache-status` stays `DYNAMIC` even when your Cache Rule matches.
- **Tracking query strings (`?utm_source=...&fbclid=...`):** Because we preserve query strings in the Cache Key to keep `_rsc` intact, every ad click with a unique `fbclid` or `gclid` creates a separate cache miss at origin. On any Cloudflare plan, add a **URL Rewrite Rule** (which runs before Cache Rules) to strip known marketing parameters while preserving `_rsc` and your real app query params.

:::advanced
### Cloudflare `Vary` support and Next.js's Pathname-Based Cache Keying direction

Historically, Cloudflare ignored most `Vary` headers outside `Accept-Encoding` (aside from `Vary for images` on Pro+). Cloudflare Cache Rules now support a `vary` configuration across all plans (Free through Enterprise) with three actions per header: `normalize`, `passthrough`, and `bypass`.

Here is how the `/_next/image` rule looks via the Cloudflare Rulesets API, normalizing `Accept` to four image MIME types while bypassing any unexpected `Vary` header:

```json
{
  "expression": "starts_with(http.request.uri.path, \"/_next/image\")",
  "description": "Cache Next.js optimized images by Accept format",
  "action": "set_cache_settings",
  "action_parameters": {
    "cache": true,
    "edge_ttl": {
      "mode": "bypass_by_default"
    },
    "browser_ttl": {
      "mode": "respect_origin"
    },
    "vary": {
      "default": { "action": "bypass" },
      "headers": {
        "accept": {
          "action": "normalize",
          "media_types": [
            "image/avif",
            "image/webp",
            "image/jpeg",
            "image/png"
          ]
        }
      }
    }
  }
}
```

Can you use `vary` to cache App Router RSC responses too? In theory you could set `rsc` and `next-router-prefetch` to `passthrough`, yet **`next-router-state-tree` has very high cardinality** because it encodes the client's current router tree. Passing it through fragments your cache and tanks hit ratio, which is why Cloudflare recommends `bypass` for high-cardinality headers.

Longer term, the Next.js team is moving toward **Pathname-Based Cache Keying**: encoding RSC variants directly in the pathname (`/my/page.rsc` and `/my/page.segments/.../segment.segment.rsc`, which already works for segment prefetches under `cacheComponents: true` and Partial Prerendering in Next 16). Once complete, CDNs will cache Next.js variants using plain pathname keys and standard `Cache-Control` headers without custom `Vary` juggling.

### Keep Cache Rules in Terraform or API config

Editing rules manually in the dashboard leads to drift between staging and production, or an accidental drag-and-drop reorder that moves a `Bypass` rule above an `Eligible for cache` rule. Store them as code (for instance Terraform's `cloudflare_ruleset` with `phase = "http_request_cache_settings"`) and review changes in pull requests.

One small Cloudflare caveat for single-file purges: **avoid adding `http.request.method eq "GET"` to your Cache Rule expression** if you rely on Purge by URL. Cloudflare's internal purge request can use a different method and miss the rule match. Cloudflare already restricts caching to `GET`/`HEAD` by default, so checking the method manually is unnecessary.
:::

## Verify every rule with `curl`

Browser DevTools can mislead you because browser disk cache and Next.js's Router Cache sit in front of the network. Run these five `curl -sI` checks from a terminal right after deploying your rules.

```bash
# 1. Static asset: expect HIT and immutable
curl -sI "https://example.com/_next/static/chunks/main.js" \
  | grep -iE "cf-cache-status|cache-control|age"

# 2. Public HTML page (run twice back-to-back):
# First call: MISS (or EXPIRED), second call: HIT with increasing age
curl -sI "https://example.com/blog/my-post" \
  | grep -iE "cf-cache-status|cache-control|content-type|age"

# 3. RSC request: MUST be DYNAMIC or BYPASS, return text/x-component,
# and must NOT poison the HTML cache from step 2
curl -sI -H "RSC: 1" "https://example.com/blog/my-post?_rsc=test123" \
  | grep -iE "cf-cache-status|content-type|vary"

# Immediately request plain HTML again to confirm no cache poisoning:
curl -sI "https://example.com/blog/my-post" \
  | grep -iE "cf-cache-status|content-type"
# Expect content-type to remain text/html

# 4. Request with a session cookie: expect DYNAMIC or BYPASS
curl -sI -H "Cookie: authjs.session-token=fake-token" "https://example.com/blog/my-post" \
  | grep -iE "cf-cache-status|cache-control"

# 5. /_next/image with two different Accept headers (run each twice):
curl -sI -H "Accept: image/avif,image/webp,*/*" \
  "https://example.com/_next/image?url=%2Fhero.jpg&w=640&q=75" \
  | grep -iE "cf-cache-status|content-type|vary"

curl -sI -H "Accept: image/jpeg" \
  "https://example.com/_next/image?url=%2Fhero.jpg&w=640&q=75" \
  | grep -iE "cf-cache-status|content-type|vary"
```

Quick reference for reading `cf-cache-status`:

| `cf-cache-status` | What it means for Next.js |
| --- | --- |
| `HIT` | Served straight from Cloudflare edge; Next.js origin was never called |
| `MISS` | Not in this edge PoP yet; fetched from origin and stored |
| `STALE` / `UPDATING` | Serving stale content via `stale-while-revalidate` while refreshing in the background |
| `EXPIRED` | Cached entry expired; fresh copy fetched from origin |
| `BYPASS` | Matched a Bypass rule, or origin sent `private`, `no-store`, or `Set-Cookie` |
| `DYNAMIC` | Not eligible for caching (Cloudflare default, or made ineligible by a Bypass rule) |

One Cloudflare quirk worth knowing: a request hitting a `Bypass cache` rule often still displays `DYNAMIC` instead of `BYPASS` when the path is not a default cached file extension (such as HTML or API routes). As long as protected routes never return `HIT`, your bypass rule is working.

## A 4-step rollout checklist

If I were setting up Cloudflare Cache Rules for a new self-hosted Next.js app tomorrow, I would follow four steps in order:

1. Disable Rocket Loader, Email Address Obfuscation, and HTML Auto Minify first to prevent hydration mismatches.
2. Make sure Next.js emits clean `Cache-Control` (or `Cloudflare-CDN-Cache-Control`) headers separating static/ISR routes from dynamic ones.
3. Add the five Cache Rules in exact order: `/_next/static/*` -> `/_next/image` (with `Vary: Accept`) -> public HTML (`bypass_by_default`) -> Bypass RSC/Prefetch/Server Actions -> Bypass API/Auth/Draft Mode at the bottom.
4. Run all five `curl -sI` tests, including the `RSC: 1` cache-poisoning check, before calling it done.

Sources I checked: [Using a CDN with Next.js](https://nextjs.org/docs/app/guides/cdn-caching), Cloudflare [Cache Rules settings](https://developers.cloudflare.com/cache/how-to/cache-rules/settings/), [Order and priority](https://developers.cloudflare.com/cache/how-to/cache-rules/order/), [Default Cache Behavior](https://developers.cloudflare.com/cache/concepts/default-cache-behavior/), and Cloudflare [Vary](https://developers.cloudflare.com/cache/concepts/vary/).
