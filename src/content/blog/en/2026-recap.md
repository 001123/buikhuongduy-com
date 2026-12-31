---
title: "2026 in Review from My GitHub: 2,159 Contributions, a 113-Day Streak, and 60 Blog Posts"
seoTitle: "2026 GitHub Recap: 2,159 Contributions & 60 Posts"
description: "My 2026 GitHub recap: homelab experiments and lab-ipxe-os (54 stars), founding KD Labs (KD Code, Simple OTP, KD Learn), and 60 bilingual blog posts."
pubDate: 2026-12-31T15:00:00+07:00
tags: [recap, github, open-source, ai, devops]
---

:::tldr
- **2,159 GitHub contributions** through Dec 30, 2026: **1,112 commits** across 27 public repos, **152 PRs**, **29 new repos** (20 original, 9 forks), and **792 private contributions**.
- My contribution graph was almost blank from January to July, then ramped up in August and hit a **113-day streak** (Sep 9–Dec 30). October peaked at **1,058 contributions**.
- Four main themes in the second half of the year: bare-metal/GitOps labs with [`lab-ipxe-os`](https://github.com/001123/lab-ipxe-os) (54 stars), founding [KD Labs](https://github.com/kd-labs-io) (`KD Code`, `Simple OTP`, `KD Learn`), rebuilding this site, and publishing **60 bilingual blog posts**.
- By primary repository language, **TypeScript** led with 655 commits, followed by **Astro** (225) and **Shell** (117).
:::

Today is the last day of 2026. Instead of trying to remember what I shipped this year from memory, I pulled the numbers straight from [my GitHub profile (`001123`)](https://github.com/001123).

The graph splits the year right down the middle. The first six months were completely blank on my personal GitHub. Activity came back in August with a few homelab scripts, and from September 9 onward I shipped every single day through December 30.

## The numbers at a glance

From January 1 through December 30, 2026, GitHub recorded **2,159 contributions** across **118 active days**:

| Metric | 2026 count |
| --- | --- |
| Total contributions | 2,159 |
| Commits in public repos | 1,112 (across 27 repos) |
| Pull requests | 152 (across 8 repos) |
| Private repo contributions | 792 |
| Repositories created | 29 (20 original, 9 forks) |
| Longest streak | 113 days (Sep 9–Dec 30) |
| Busiest month | October (1,058 contributions) |
| Busiest single day | Nov 21 (160 contributions) |
| Most-starred public repo | `001123/lab-ipxe-os` (54 stars) |

Looking at the monthly breakdown makes the shift obvious:

| Month | Contributions | Active days | Main focus |
| --- | --- | --- | --- |
| Jan–Jun 2026 | 0 | 0 | No activity on personal GitHub |
| Jul 2026 | 1 | 1 | Forked `LoPass` to explore |
| Aug 2026 | 27 | 4 | Started Proxmox, RKE2, and Talos labs |
| Sep 2026 | 277 | 22 | Bare-metal/GitOps, `lab-ipxe-os`, founded KD Labs & `Simple OTP` |
| Oct 2026 | 1,058 | 31 / 31 | Peak month: ZTP/iPXE, AI/SDLC prototypes, `KD Code`, private work |
| Nov 2026 | 699 | 30 / 30 | `KD Learn` (225 commits, 90 PRs), `KD Code` releases, site build & revamp |
| Dec 2026 | 97 | 30 (through Dec 30) | Daily writing (31 bilingual posts), switching dev machine to Windows 11 |

Grouping public commits by each repo's primary language puts **TypeScript** well ahead at 655 commits (about 59%). **Astro** comes second with 225 commits (this site plus `kd-io-vn`), followed by **Shell** (117 commits from homelab scripts) and **JavaScript** (56). The remaining slice is split across Jinja, HTML, Markdown, Python, Jupyter Notebook, and a small Rust experiment (`ipxe-ztp-rs`).

Another 792 contributions went into private repositories, mostly in October and November. The rest of this post focuses on the public repos you can inspect directly.

## Aug–Oct: bare-metal labs, GitOps, and an unexpected hit with `lab-ipxe-os`

My first burst of public commits in 2026 was infrastructure and homelab automation. Between mid-August and early October, I spun up a series of labs for bare-metal provisioning, virtualization, and GitOps-managed Kubernetes:

- `proxmox-rancher-rke2-lab`, `lab-talos-cluster-api`, `gitops-opennebula`, `lab-harvester-gitops` (77 commits), `lab-rke2-gitops` (36 commits), `lab-proxmox-scripts`, and `lab-hetzner-gitops-k3s` (17 commits).
- Several of those are now marked `DEPRECATED`. I left them public because they did their job: testing whether a stack was worth keeping before investing more time in it.

The project that stuck and drew outside attention was [`001123/lab-ipxe-os`](https://github.com/001123/lab-ipxe-os) (70 commits, 12 releases from `v0.0.1` to `v0.0.12`, **54 stars**). It is an iPXE and Cloud-Init autoinstall server built with **Bun and TypeScript**, compiled into a **single binary** with an embedded Web UI, SQLite state machine to prevent boot loops by MAC address, and VitePress docs. Plug in a machine on the network and it provisions Ubuntu Server 24.04, Talos Linux, or openSUSE Leap Micro, then bootstraps K3s/RKE2 with ArgoCD.

From there I split out `lab-v-ipxe` (28 commits) focused strictly on Ubuntu autoinstall and ran a quick Rust rewrite experiment (`ipxe-ztp-rs`) to compare the single-binary trade-offs between Bun and Rust.

## Sep–Nov: founding KD Labs and building tools for myself

In late September I set up the [`kd-labs-io`](https://github.com/kd-labs-io) GitHub org and built [`kd-io-vn`](https://github.com/kd-labs-io/kd-io-vn) (45 commits in Astro) as a home for my open-source projects and technical notes. The three main projects under it all started from tools I wanted for my own daily work.

### Simple OTP: a zero-network 2FA app

[`kd-labs-io/simple-otp`](https://github.com/kd-labs-io/simple-otp) (30 commits) is an open-source 2FA mobile app for iOS and Android built with a strict **zero-network** boundary: no internet permission, no cloud sync, and vault keys encrypted with AES-256-GCM inside iOS Keychain and Android Keystore. It went live on the [Apple App Store](https://apps.apple.com/us/app/simple-otp/id6816673973) in October. Later, when I moved my main machine to Windows 11, the repo's GitHub Actions workflow kept building and signing iOS releases without needing a Mac on my desk.

### KD Code: a VS Code extension for multiple coding agents

At the end of October I started [`kd-labs-io/kd-code-extension`](https://github.com/kd-labs-io/kd-code-extension) (168 commits, 8 releases `v0.0.1`–`v0.0.8` in November). I wrote a dedicated post on [why I built KD Code](/en/blog/why-i-built-kd-code/). The short version: I wanted to stay inside stock VS Code, talk to Claude, Codex, and OpenCode through the **Agent Client Protocol (ACP)**, isolate parallel chats in separate **git worktrees**, compare outputs with Best-of-N, and export traces over OpenTelemetry. It is now published on the Visual Studio Marketplace and Open VSX.

### KD Learn: my busiest public repo of 2026

By commit and PR volume, [`kd-labs-io/kd-learn`](https://github.com/kd-labs-io/kd-learn) topped everything else in 2026: **225 commits** and **90 PRs**, packed into a sprint in mid-November. My two heaviest days of the entire year (Nov 21 with 160 contributions and Nov 22 with 133) went straight into this repo.

KD Learn is a **self-hosted**, AI-guided learning web app (pnpm + Turborepo monorepo, Astryx UI, with a Capacitor mobile phase planned). Three agents share the lesson history: `Prober` checks what you already know, `Teacher` builds a DAG plan and walks through it step by step, and `Practitioner` generates exercises from a **knowledge graph** extracted after each session.

Outside KD Labs, October and November also included a few side experiments: `dsh-bot-demo-mvp-1` (63 commits testing an AI-gated SDLC walkthrough), `happier-chat` (29 commits), and two `happier-solutions` repos: `tmdn` (56 commits, an Astro + Cloudflare D1 monorepo) and `happier-image-converter` (a browser-only WebAssembly image optimizer). I also sent two external open-source PRs: a merged PR to [`Emanuele-web04/synara#2008`](https://github.com/Emanuele-web04/synara/pull/2008) for dragging editor folders into the composer, and a Vietnamese translation PR to [`neuland/micro-frontends#108`](https://github.com/neuland/micro-frontends/pull/108).

## Nov–Dec: rebuilding `buikhuongduy.com` and 60 bilingual posts

I created [`001123/buikhuongduy-com`](https://github.com/001123/buikhuongduy-com) on November 8. By the end of December it had **180 commits** and **53 PRs**, my second-most-active public repo of the year.

At the end of November, I spent 3 days (Nov 26–28) revamping the entire site UI with coding agents while keeping **100 across all Lighthouse categories** enforced in CI. I documented the workflow and performance fixes in [rebuilding my site in 3 days](/en/blog/revamping-my-site-with-ai-agents/) and [hitting a 100 Lighthouse score](/en/blog/perfect-lighthouse-score/).

Counting the files under `src/content/blog/` surprised me most. Across November and December, I published **60 bilingual blog posts** (60 in Vietnamese and 60 in English, 120 Markdown files total): **29 in November** and **31 in December**.

Here is how those 60 posts break down by topic:

| Category | Posts | Highlights |
| --- | --- | --- |
| AI & Agents | 12 | AI-Native, KD Code, A2UI 1.0, Vercel UI SDK, Promptfoo, Claude Opus 5.6, Claude Code in large codebases |
| DevOps & Tooling | 10 | Sub-30s CI, Kubernetes for frontend devs, Vite 2026, Bun 1.5, pnpm 12, Portless, PostgreSQL 19, MySQL vs PostgreSQL |
| HackerRank | 6 | Self-checking skills across 5 certifications (SQL, Problem Solving, JS, REST API, Node.js) plus the interview shift |
| React | 5 | React 19.3, React Compiler, Astryx, StyleX, React vs Vue vs Angular at the end of 2026 |
| DSA | 5 | DSA fundamentals, Big-O, TypeScript data structures from scratch, Two Sum, LeetCode 121 |
| Performance | 4 | 100 Lighthouse score, PageSpeed Insights, gtag + Partytown, Cloudflare Rocket Loader vs Astro View Transitions |
| Web Platform | 4 | DBSC, HTML-in-Canvas, HTTP security headers on Cloudflare Pages, iOS browser engine rules |
| TypeScript | 4 | TypeScript 7.1 RC, Generics, `type` vs `interface`, 10 common misconceptions |
| Front-end System Design | 3 | Cheatsheet, Autocomplete, Micro-frontends |
| Next.js | 3 | App Router rendering modes, 4 caching layers, Cloudflare Cache Rules for Next.js |
| Astro & Personal notes | 4 | Why Astro, Astro October 2026, Hello, [switching from macOS to Windows 11](/en/blog/switching-from-macos-to-windows-11/) |

December was also when I moved my daily dev setup from macOS to a Windows 11 mini PC running WSL2, then wrote down the full setup along with the four OpenSSH traps I hit migrating SSH keys.

## What stuck after four months of daily shipping

Shipping 90 PRs in `kd-learn`, 53 PRs on this blog, and a 3-day UI overhaul happened because I ran coding agents in parallel. The speed boost is obvious, yet what actually let me merge fast was the layer of checks at the door: `astro check`, Lighthouse CI locked at 100, pre-push hooks, and unit tests around core logic. Without those guardrails, moving faster just ships bugs faster.

August and September also cured me of hesitating to archive dead ends. Most of the Proxmox, Harvester, OpenNebula, and Talos repos never reached production and got marked `DEPRECATED` within weeks. Fighting manual OS installs across those throwaway labs is what produced `lab-ipxe-os`, the repo people ended up starring most.

Writing turned out to be the strictest fact-checker. Putting out 60 posts in two months forced me to run examples instead of relying on memory. Several topics I thought I knew cold (Next.js cache layers, Big-O edge cases, Cloudflare Pages `_headers` behavior) revealed small mistakes the moment I had to test them for a post.

## Looking ahead to 2027

I have no commit target or streak goal for next year. The plan is straightforward: keep pushing **KD Code** and **KD Learn** forward (including the mobile phase), keep **Simple OTP** solid, and keep writing here whenever I run into a hard problem or a new release worth unpacking.

Thanks for reading my posts or stopping by any of my repos in 2026. Wishing you a healthy 2027 with fewer production bugs.
