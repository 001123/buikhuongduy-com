---
title: "Portless: Dropping Local Port Numbers, Pros, Cons, and Why It Is Worth Using"
seoTitle: "Portless Review: Pros, Cons, and Why Ditch localhost:3000"
description: "Portless by Vercel Labs replaces localhost:3000 with stable https://myapp.localhost URLs via a local HTTPS and HTTP/2 reverse proxy. A look at how it works, why to use it, its strengths, and real trade-offs."
pubDate: 2026-12-14T12:30:00+07:00
category: devops
tags: [portless, dev-tools, localhost, https, proxy, git-worktree, ai-agents]
---

:::tldr
- **[Portless](https://portless.sh/)** (Vercel Labs, Apache-2.0) replaces `localhost:3000` with stable named URLs like `https://myapp.localhost`.
- Under the hood, it runs a local **HTTPS + HTTP/2 reverse proxy on port 443**, auto-assigns each app a free port in `4000–4999`, and routes requests by hostname.
- Fixes recurring local dev annoyances: `EADDRINUSE` port collisions, cookies bleeding across apps on `localhost`, juggling multiple Git worktrees, and AI coding agents hitting the wrong port.
- Covers monorepos, Turborepo, Docker Compose (`portless compose up`), custom TLDs for strict OAuth (`--tld dev.example.com`), sharing via Tailscale/ngrok/Cloudflare, and a built-in MCP server (`portless mcp`).
- Trade-offs to keep in mind: still **pre-1.0** (`0.19.x`), requires **Node.js 24+**, prompts for admin/`sudo` on first run to trust a local CA, and adds a proxy layer when debugging network or HMR issues.
:::

Every web developer knows this routine. You spin up a second repo, port 3000 throws `EADDRINUSE`, and the framework quietly bumps it to 3001. The next day you stop one server, start another, refresh an open tab, and stare at the wrong project.

Cookies make it worse. Browsers scope cookies to `localhost` regardless of port, so logging into one app wipes out the session of another. Add two or three Git worktrees or an AI coding agent checking the UI in a headless browser, and keeping track of which service lives on `3002` versus `5174` turns into pointless friction.

[Portless](https://portless.sh/) from Vercel Labs tackles that exact mess.

## How Portless works

Instead of pointing your browser at raw dev server ports, traffic goes through a lightweight background reverse proxy. The proxy listens on port `443` (HTTPS + HTTP/2 by default) and forwards requests by `.localhost` hostname.

```mermaid
flowchart LR
  B["Browser<br/>https://myapp.localhost"] --> P["Portless proxy<br/>port 443 (HTTPS + HTTP/2)"]
  B2["Browser<br/>https://api.myapp.localhost"] --> P
  P --> A1["Next.js / Vite<br/>127.0.0.1:4128"]
  P --> A2["API server<br/>127.0.0.1:4603"]
```

Modern browsers automatically resolve `*.localhost` to `127.0.0.1` (and `::1`), so you do not have to touch `/etc/hosts` for standard setups.

Installing globally and running a project takes two commands:

```bash
npm install -g portless
portless
```

Bare `portless` reads the `"dev"` script from `package.json`, infers the app name (from `package.json`, git root, or directory name), starts the proxy if needed, assigns an available port in `4000–4999`, and prints a URL like `https://myapp.localhost`.

To wire it directly into `package.json`:

```diff
- "dev": "next dev"                  # http://localhost:3000
+ "dev": "portless run next dev"     # https://myapp.localhost
```

Frameworks like Next.js and Nuxt pick up the injected `PORT` environment variable on their own. For tools that ignore `PORT` (Vite, Astro, Angular, Expo, React Router, Wrangler), Portless automatically injects `--port` and `--host` (`--ip` and `--inspector-port 0` for Wrangler so parallel worktrees do not collide on inspector port `9229`).

A few commands you end up using often:

```bash
portless myapp next dev          # Explicit hostname: https://myapp.localhost
portless api.myapp pnpm start    # Subdomains per service
portless alias backend 8080      # Point a hostname at an existing server on 8080
portless list                    # Show active routes and assigned ports
portless doctor                  # Check CA trust, proxy health, and DNS
```

Opening `https://portless.localhost` in your browser also shows a live dashboard of active routes.

## Why use Portless

If you only ever run one app on `localhost:3000`, Portless will feel unnecessary. It starts paying off the moment you have two or more local services running at once.

### No port collisions, no wrong app on refresh

When your apps stay at `https://shop.localhost` and `https://admin.localhost`, your bookmarks, `.env` files, browser history, and links pasted into team chat never go stale. Stopping and starting servers in a different order never hijacks an existing browser tab.

### Real cookie and `localStorage` isolation

This is the most practical win for daily web work. Because browsers ignore ports when matching cookies, `localhost:3000` and `localhost:3001` share one cookie jar. Two local apps using a generic cookie like `session_id` clobber each other constantly.

With `app-a.localhost` and `app-b.localhost`, each app gets its own cookie scope and `localStorage`. Even browser address-bar autocomplete becomes clean again.

### Smooth parallel Git worktrees

Many developers (and parallel agent workflows) now rely on `git worktree` to keep several branches checked out at once. Normally, starting a second worktree means editing ports by hand or watching dev servers shift port numbers unpredictably.

`portless run` detects linked worktrees and automatically prepends the branch name:

```bash
# Main worktree
portless run next dev   # -> https://myapp.localhost

# Linked worktree on branch "fix-ui"
portless run next dev   # -> https://fix-ui.myapp.localhost
```

If you switch branches inside the same worktree folder and want the URL to stay fixed, set `worktree.prefix` to `"directory"` in `portless.json`.

### Local HTTPS and HTTP/2 out of the box

Several browser behaviors change between plain HTTP and HTTPS: `Secure` and `SameSite=None` cookies, WebCrypto, Service Workers, and secure-context APIs. Setting up `mkcert` per project works, though every framework wires TLS flags differently.

Portless turns on HTTPS + HTTP/2 by default. There is a nice speed bonus too: browsers cap HTTP/1.1 at **6 concurrent connections per host**, which bottlenecks unbundled dev servers like Vite when loading hundreds of modules. HTTP/2 multiplexes those requests over one connection. WebSockets for HMR keep working across both HTTP/1.1 `Upgrade` and HTTP/2 extended `CONNECT` (RFC 8441).

### Deterministic URLs for AI coding agents

When you ask a coding agent to launch a dev server and verify a page in a browser or hit an API endpoint, one of the most common failures is the agent guessing `localhost:3000` while the server actually landed on `3001`.

Portless makes the URL predictable and discoverable. It ships two integrations specifically for agent workflows:

- A skill teaching agents how to start servers and look up URLs: `npx skills add vercel-labs/portless`.
- A built-in MCP server (`portless mcp`) so clients can list routes, resolve URLs, and wait for a service to become ready.

```json
{
  "mcpServers": {
    "portless": { "command": "portless", "args": ["mcp"] }
  }
}
```

## Pros

Beyond the core pitch, Portless (as of `0.19.1`) handles a lot of rough edges that older local proxy tools left to the user.

You can adopt it on your own without forcing the rest of the team. Keep `"dev": "next dev"` in `package.json`: anyone who wants named URLs runs `portless`, and everyone else keeps running `npm run dev`. Even if `portless run` is wired into the script, setting `PORTLESS=0` bypasses the proxy right away.

Monorepos and Turborepo work with minimal setup. Running `portless` at the workspace root reads `pnpm-workspace.yaml` or `"workspaces"` and starts every package with a `dev` script. Each proxied app gets `PORTLESS_URL_<APP>` (such as `PORTLESS_URL_API_MYREPO`) so services can call each other without hardcoded ports, and the variable name stays stable across Git worktrees.

It also stretches well beyond Node dev servers:

- `portless compose up` gives Docker Compose HTTP services `https://<service>.<project>.localhost` URLs while keeping database and cache ports (`5432`, `3306`, `6379`, `27017`) untouched so existing connection strings keep working.
- For Laravel, Go, or Phoenix, `--port-var` / `--host-var` and `{PORT}` / `{HOST}` placeholders pass the assigned port cleanly.
- When strict OAuth providers like Google or Apple reject `.localhost` and `.test` redirect URIs, `portless proxy start --tld dev.example.com` gives you `https://myapp.dev.example.com`, matching production domain structure.
- Built-in sharing flags (`--tailscale`, `--funnel`, `--ngrok`, `--netbird`, `--cloudflare` quick tunnel with no account required) plus `--lan` mode and `portless trust --device` (prints a QR code to install the local CA on a phone) make cross-device testing fast.

One small detail that shows real care: when setting `NODE_EXTRA_CA_CERTS` on child processes, Portless merges its CA with any existing bundle instead of overwriting it, so corporate proxy certificates keep working.

## Cons and trade-offs

Portless is lightweight, yet it still introduces real trade-offs worth knowing before adopting it.

### Still pre-1.0

At `0.19.x`, the docs explicitly note that state directory (`~/.portless`) format changes between releases can require rerunning `portless trust`. If your team standardizes on it, pin the version in `devDependencies` (`npm install -D portless`) rather than relying on drifting global installs.

### Requires Node.js 24 or later

This is the sharpest immediate constraint. Portless requires `node >= 24` (or Bun `1.4.4+` if running the HTTPS proxy under Bun). Teams stuck on Node 20 or 22 due to legacy native modules will hit a wall unless they manage a separate Node runtime for tooling.

### Local CA trust and first-run admin/`sudo` prompt

Listening on port `443` and serving trusted local HTTPS requires installing a local root CA into the OS trust store (auto-elevating via `sudo` on macOS/Linux and using `certutil` on Windows).

A few setups require extra steps:

- Linux with Chrome/Chromium needs NSS `certutil` (`libnss3-tools` on Debian/Ubuntu, `nss-tools` on Fedora) so Portless can update `~/.pki/nssdb`, followed by a browser restart.
- NixOS lacks `update-ca-certificates`, so you must wire `ca.pem` declaratively through `security.pki.certificateFiles` or fall back to `--no-tls`.
- Embedded macOS WebViews (`WKWebView`) often ignore user-installed root CAs, and remote SSH sessions run the proxy on the remote host. Both require `--no-tls` or manually importing `ca.pem` locally.

### One more proxy layer when debugging

Requests now travel `Browser -> Portless proxy -> Dev server`. When something breaks, you have to tell proxy errors apart from app errors (Portless adds an `X-Portless: 1` header and emits codes like `502 Bad Gateway`, `504 Gateway Timeout`, and `508 Loop Detected`).

A few specific gotchas come up often:

- A frontend dev server (Vite, webpack) proxying `/api` to another Portless app without `changeOrigin: true` triggers a `Host` header loop and returns `508 Loop Detected`.
- Some Vite-based tools (like Storybook) may connect their HMR socket directly to the raw app port unless you configure `server.hmr` (or `server.ws` on Vite 8.1+) from `PORTLESS_URL`.
- Sibling Node processes started **outside** Portless (for example, running `pnpm vitest` in another terminal and calling `fetch("https://api.localhost")`) will reject the local CA until you load `eval "$(portless env)"`.

### Windows shell quirks and wrapped commands

On Windows, Portless launches wrapped commands via `cmd.exe`, which leaves `$PORT` literal instead of expanding it. Using the `{PORT}` placeholder (`portless run storybook dev -p {PORT}`) or falling back to `portless alias` avoids the issue.

Automatic `--port` flag injection also only fires when Portless recognizes the framework at the start of the command (or after `npx`/`pnpm`/`bun`). Compound scripts using `&&` or `;`, leading env assignments like `NODE_ENV=development vite`, or commands wrapped in `sh -c '...'` skip auto-injection, so you must forward the port yourself.

### External Origin configuration needs updating

Moving from `http://localhost:3000` to `https://myapp.localhost` changes the request `Origin`. Backend CORS allowlists, local webhooks, and third-party OAuth callback URLs all have to be updated to match.

:::advanced
### Three common pitfalls and quick fixes

**1. Vite proxy hits `508 Loop Detected` calling another Portless app**

Set `changeOrigin: true` so Vite rewrites the `Host` header instead of forwarding the frontend's hostname back into the proxy:

```ts
// vite.config.ts
export default defineConfig({
  server: {
    proxy: {
      "/api": {
        target: "https://api.myapp.localhost",
        changeOrigin: true,
        ws: true,
      },
    },
  },
});
```

**2. Sibling test runners fail with a self-signed TLS error**

Export the merged `NODE_EXTRA_CA_CERTS` (and optionally resolve service URLs) before starting the runner:

```bash
eval "$(portless env API_URL=api)"
pnpm vitest
```

**3. Vite or Storybook HMR breaks over HTTPS**

Read `PORTLESS_URL` so the client WebSocket points back at the proxy port (`server.ws` in Vite 8.1+, `server.hmr` on earlier versions):

```ts
const url = process.env.PORTLESS_URL;
const proxy = url ? new URL(url) : undefined;
const secure = proxy?.protocol === "https:";

export default defineConfig({
  server: {
    hmr: proxy
      ? {
          protocol: secure ? "wss" : "ws",
          clientPort: Number(proxy.port) || (secure ? 443 : 80),
        }
      : undefined,
  },
});
```
:::

## When to use it (and when to skip it)

A quick gut check based on your day-to-day setup:

| Scenario | Worth adopting Portless? |
| --- | --- |
| Multi-app monorepo (web, admin, docs, api) | **Yes.** No port juggling, and `PORTLESS_URL_<APP>` wires services together automatically. |
| Multiple Git worktrees or parallel coding agents | **Yes.** Each worktree gets its own subdomain and agents stop guessing ports. |
| Several local projects with auth/cookies | **Yes.** Clean cookie and `localStorage` isolation with local HTTPS ready. |
| Docker Compose stacks colliding on port 8080 | **Yes.** `portless compose up` isolates HTTP hostnames while preserving DB ports. |
| Single small app on port 3000, machine on Node 20 | **Skip for now.** Upgrading Node and adding a proxy layer is more work than it saves. |
| Locked-down corporate laptop blocking root CA installs | **Try `--no-tls` or skip.** Losing HTTPS and HTTP/2 removes half the benefit. |

## Closing thoughts

Portless solves a small problem that shows up every single day in web development. Its best quality is restraint: no hand-written nginx or Caddy configs, no forcing teammates onto a new workflow, and sensible defaults for how local dev actually looks in 2026 with Git worktrees, local HTTPS/HTTP2, Docker Compose, and AI agents.

For me, clean cookie isolation across projects and painless multi-worktree URLs are already enough to keep it installed globally. If you are on Node 24+, running `npm install -g portless` and typing `portless` inside an existing project takes a minute to try, and leaves nothing behind in the repo if you decide against it.

Homepage: [portless.sh](https://portless.sh/) · Docs: [portless.sh/why](https://portless.sh/why) · Source: [github.com/vercel-labs/portless](https://github.com/vercel-labs/portless)
