---
title: "Configuring HTTP Security Headers on Cloudflare Pages from a Real _headers File"
seoTitle: "HTTP Security Headers on Cloudflare Pages: Real-World Setup"
description: "A line-by-line walkthrough of the public/_headers file running this Astro static site on Cloudflare Pages: HSTS, X-Robots-Tag for JSON and PDFs, why CSP and X-Frame-Options are intentionally omitted, curl -I checks, and a SHA-256 CSP path."
pubDate: 2026-12-20T11:30:00+07:00
category: web-platform
tags: [web-platform, http, security-headers, cloudflare-pages, csp, astro]
draft: false
---

:::tldr
- **This site's `public/_headers` file is intentionally small:** it only sets `Strict-Transport-Security` on `/*` and `X-Robots-Tag: noindex` on non-HTML paths.
- **No duplicating zone-level headers:** `X-Content-Type-Options` and `Referrer-Policy` are already added by the Cloudflare zone, so they stay out of `_headers`.
- **`X-Robots-Tag: noindex` covers what `<meta name="robots">` cannot:** JSON and PDF files have no `<head>`, so indexing has to be controlled at the HTTP header level.
- **Deliberately omitting `Content-Security-Policy` and `X-Frame-Options`:** this is a public static blog with no logins or user input, and Astro inlines CSS and small scripts for speed. That trade-off only fits static public sites, never apps with authentication or sensitive user data.
- **Verify after every deploy:** run `curl -I` (or `curl -sI`) against production URLs for both HTML pages and non-HTML assets to inspect what the edge actually sends.
:::

When deploying an Astro static site to Cloudflare Pages, it is tempting to copy a 15-line security headers snippet from a checklist and drop it into `public/_headers`. That usually leads to one of two problems: duplicating headers Cloudflare already injects, or shipping a strict policy that breaks your own inline CSS and scripts in production.

This post walks through the exact `public/_headers` file running this site, why each rule is there, why a few common headers are left out, and how I verify the live response with `curl`.

## The full `public/_headers` file in production

Cloudflare Pages reads a `_headers` file from the build output directory. In Astro, placing it at `public/_headers` copies it straight into `dist/_headers`. Here are all 20 lines currently deployed on this site:

```text
# Security headers for every response (Cloudflare Pages).
# X-Content-Type-Options and Referrer-Policy are already added by the Cloudflare zone, so they are not repeated here.
# No Content-Security-Policy and no X-Frame-Options: static site with no user input or logins, and pages may be embedded in iframes.
/*
  Strict-Transport-Security: max-age=31536000; includeSubDomains

# The search index feeds the search page; keep the raw JSON out of search results.
/search/index.json
  X-Robots-Tag: noindex
/en/search/index.json
  X-Robots-Tag: noindex

# The CV PDF lives at a stable URL for sharing, but stays out of search results.
/cv/*
  X-Robots-Tag: noindex

# Page versions read by the next deploy to find changed URLs (scripts/indexnow.mjs).
/indexnow.json
  X-Robots-Tag: noindex
```

It looks sparse compared to generic hardening guides. Every line (and every omission) reflects how this site is built and hosted.

## `Strict-Transport-Security` on `/*` and what the Cloudflare zone already handles

The only header applied globally to `/*` in `public/_headers` is:

```http
Strict-Transport-Security: max-age=31536000; includeSubDomains
```

HSTS tells the browser that for one year (`31536000` seconds), every request to this domain and its subdomains (`includeSubDomains`) must go over HTTPS. The browser upgrades `http://` to `https://` locally before sending a packet, saving a redirect round-trip and cutting off protocol downgrade attempts on untrusted networks.

I left out the `preload` directive on purpose. Once a domain lands on browser HSTS preload lists, removing it takes months if you ever spin up an internal subdomain without HTTPS ready. Setting `max-age=31536000; includeSubDomains` gives strong protection without locking the domain in permanently.

What about `X-Content-Type-Options: nosniff` (to stop MIME sniffing) and `Referrer-Policy`? Line 2 of `public/_headers` explains it: the Cloudflare zone already attaches both at the domain layer via Cloudflare's zone settings / Managed Transforms. Repeating them inside `_headers` risks duplicate headers or drift between the Cloudflare dashboard and git. Keeping one source of truth per header avoids surprises later.

## Using `X-Robots-Tag: noindex` for non-HTML resources

Controlling search indexing on HTML pages is straightforward. In `src/layouts/Layout.astro` (line 97), every page renders a meta tag:

```html
<meta name="robots" content={noindex ? "noindex, follow" : "index, follow, max-image-preview:large"} />
```

The 404 page, internal search pages, and thin category pages just pass `noindex={true}` to `Layout.astro`.

Non-HTML assets are a different story. JSON and PDF files have no `<head>` for a `<meta name="robots">` tag. On this site, three groups of public non-HTML URLs need to stay reachable by browsers or scripts while staying out of Google search results:

- `/search/index.json` and `/en/search/index.json`: the JSON indexes powering client-side search. Browsers need to fetch them, but raw JSON showing up in search results helps nobody.
- `/cv/*`: a PDF resume hosted at a stable URL for direct sharing, kept out of search indexes.
- `/indexnow.json`: a build manifest written by `scripts/indexnow.mjs` so the next deploy can diff URL versions and submit changed pages to IndexNow.

`X-Robots-Tag: noindex` handles all of them cleanly. Search crawlers (Googlebot, Bingbot) read the HTTP header regardless of content type, whether `application/json` or `application/pdf`.

One common trap: do not use `robots.txt` `Disallow` when you want an already-crawled URL removed from search results. If `robots.txt` blocks the crawler, it never fetches the resource, never sees `X-Robots-Tag: noindex`, and can keep listing the bare URL without a snippet. Allowing crawling while serving `X-Robots-Tag: noindex` is the reliable way to keep those files out of the index.

## Why `Content-Security-Policy` and `X-Frame-Options` are intentionally omitted

This is the trade-off that deserves the most clarity.

First, the boundary: **this decision only applies to a public static site with no logins, no session cookies, no user-submitted input, and no private user data.** If you are building a SaaS app, an admin dashboard, an e-commerce store, or anything with authentication or sensitive data, do not skip `Content-Security-Policy` or framing protection (`frame-ancestors` in CSP or `X-Frame-Options`).

On this static blog, enabling a strict policy like `script-src 'self'; style-src 'self'` immediately collides with three performance choices already in the codebase.

First, `astro.config.mjs` (lines 114–116) inlines all stylesheets into the HTML to eliminate a render-blocking CSS request:

```js
build: {
  inlineStylesheets: 'always',
},
```

Second, `astro.config.mjs` (lines 155–159) configures Vite to inline small JavaScript files (up to 8 KB, such as the view transitions router, hero script, and command palette) directly into the HTML so they do not compete with the LCP hero image on slow mobile connections:

```js
vite: {
  build: {
    assetsInlineLimit: (filePath, content) =>
      filePath.endsWith('.js') ? content.length <= 8 * 1024 : undefined,
  },
},
```

Third, `src/layouts/Layout.astro` (lines 155–189) runs a small `<script is:inline>` block in `<head>` to apply the light/dark theme and reading mode (`tldr`, `normal`, `advanced`) before first paint and on `astro:before-swap` view transitions, preventing a flash of wrong theme.

With those three choices in place, adding CSP forces an awkward split:

1. Add `'unsafe-inline'` to `script-src` and `style-src` so the site keeps working. That strips away the main XSS protection CSP is meant to provide, leaving a header that mostly exists to satisfy scanner checklists.
2. Externalize every stylesheet and script, or compute SHA-256 hashes for every inline block across every generated HTML page on each build. On a static site with over a hundred pages and component-level inline chunks, that adds build and maintenance complexity to guard against XSS on pages that have no user input or authenticated state.

`X-Frame-Options` follows similar reasoning. Its job is preventing clickjacking, where an attacker loads your page inside a hidden `<iframe>` to trick a logged-in user into clicking a sensitive button. A static blog has no logged-in session and no state-changing actions to hijack. Meanwhile, letting readers or preview tools embed a post in an iframe is harmless, so `public/_headers` leaves framing open.

When does this trade-off stop making sense? The moment the site adds authenticated comments, any login flow (OAuth, passkeys, session cookies), payments, or forms handling sensitive data. Once there is user state to protect, maintaining a real CSP becomes well worth the cost.

:::advanced
### Designing a SHA-256 hash-based CSP if the site later needs stricter rules

Suppose you later add interactive features that justify a real `Content-Security-Policy` while keeping the static Cloudflare Pages architecture (meaning no per-request server rendering to generate fresh nonces). The clean static approach is a **SHA-256 hash-based CSP**.

How browsers verify it is straightforward: for every inline `<script>` or `<style>` block in the HTML, the browser hashes the exact UTF-8 bytes between the opening and closing tags with SHA-256, Base64-encodes the digest, and checks whether `'sha256-...'` appears in the `Content-Security-Policy` header. If it matches, the block runs without `'unsafe-inline'`.

You can inspect the hashes for the inline scripts emitted by `astro build` (including the theme script in `Layout.astro`) with a small Node.js script:

```js
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

const html = readFileSync("dist/index.html", "utf8");
const scriptPattern = /<script(?![^>]*\bsrc=)(?![^>]*type="application\/ld\+json")[^>]*>([\s\S]*?)<\/script>/g;

for (const match of html.matchAll(scriptPattern)) {
  const hash = createHash("sha256").update(match[1], "utf8").digest("base64");
  console.log(`'sha256-${hash}'`);
}
```

A few practical constraints when wiring this into Astro + Cloudflare Pages:

- **Automate it in `astro:build:done`:** changing even a single space inside `<script is:inline>` or tweaking CSS with `inlineStylesheets: 'always'` changes the hash. Never copy hashes by hand. Write a small Astro integration that scans built HTML in `dist/` and writes the generated policy into `dist/_headers`.
- **Watch Cloudflare Pages `_headers` limits:** Cloudflare Pages caps `_headers` at 100 rules and 2,000 characters per header line. If `assetsInlineLimit` inlines different small scripts on different pages, a site-wide list of `'sha256-...'` tokens can hit that 2,000-character ceiling quickly. In practice, you will want to disable `assetsInlineLimit` for `.js` files and keep only the shared anti-FOUC `<script is:inline>` inlined so you only track one or two stable hashes.
- **Roll out with report-only first:** start with `Content-Security-Policy-Report-Only` so you can catch real browser violations (including Partytown workers under `/~partytown/` if analytics are enabled) before enforcing the policy:

```http
Content-Security-Policy-Report-Only: default-src 'self'; script-src 'self' 'sha256-<layout-script-hash>'; style-src 'self' 'sha256-<inline-style-hash>'; img-src 'self' data:; object-src 'none'; base-uri 'self'; frame-ancestors 'none'
```

- **When to switch to nonces:** if the project moves to Cloudflare Pages Functions or Workers to render dynamic HTML per request (for example, authenticated pages), a per-request cryptographic nonce (`'nonce-<random>'`) paired with `'strict-dynamic'` is far easier to maintain than precomputing static hashes at build time.
:::

## Verifying live HTTP response headers with `curl -I`

Writing `public/_headers` and running `astro build` only proves the file landed in `dist/_headers`. To confirm Cloudflare Pages applies your rules at the edge and that nothing clashes with zone-level headers, inspect the live response with `curl -I` after deploying.

Check a regular HTML page:

```bash
curl -sI https://buikhuongduy.com/ | grep -iE '^(http/|strict-transport-security|x-content-type-options|referrer-policy|content-security-policy|x-frame-options|x-robots-tag)'
```

You should see `strict-transport-security` coming from `public/_headers` alongside `x-content-type-options` and `referrer-policy` injected by the Cloudflare zone:

```http
HTTP/2 200
strict-transport-security: max-age=31536000; includeSubDomains
x-content-type-options: nosniff
referrer-policy: strict-origin-when-cross-origin
```

Next, check the non-HTML endpoints to verify `X-Robots-Tag: noindex` is attached:

```bash
curl -sI https://buikhuongduy.com/search/index.json | grep -iE '^(http/|content-type|x-robots-tag|strict-transport-security)'
curl -sI https://buikhuongduy.com/en/search/index.json | grep -iE '^(http/|content-type|x-robots-tag|strict-transport-security)'
curl -sI https://buikhuongduy.com/indexnow.json | grep -iE '^(http/|content-type|x-robots-tag|strict-transport-security)'
```

Each JSON response should include both `strict-transport-security` (inherited from `/*`) and `x-robots-tag: noindex` (from its specific path rule). If you host files under `/cv/`, run `curl -sI` against a real PDF URL there as well to confirm the `/cv/*` wildcard matches.

One detail worth remembering: preview deployments on `*.pages.dev` do not always inherit the custom domain's Cloudflare zone settings. Always run `curl -sI` against the production domain after merging so you see the exact header set your visitors receive.

## Keep `_headers` short and explicit

A good `_headers` file is short enough to read in ten seconds, with every line accounted for. Declare what the platform does not add for you (`Strict-Transport-Security`, `X-Robots-Tag` for JSON and PDFs), leave zone-managed headers (`X-Content-Type-Options`, `Referrer-Policy`) in one place, and document any deliberate omissions like `Content-Security-Policy` or `X-Frame-Options` right in the file comments. Six months later, those comments save you from wondering whether something was forgotten or left out on purpose.
