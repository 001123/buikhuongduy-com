---
title: "What's new in pnpm 12? Why CI can fail after a successful install"
seoTitle: "What's new in pnpm 12? Rust, lockfiles and upgrading from 11"
description: "I ran pnpm 11 and 12 against this blog's lockfile, compared peer check exit codes, and looked at what changes for CI, Git dependencies and Node.js versions."
pubDate: 2026-12-13T21:15:00+07:00
category: devops
tags: [pnpm, nodejs, ci-cd, tooling, release]
---

:::tldr
- The Rust rewrite in pnpm 12 reads pnpm 11's `pnpm-lock.yaml` and store. Keep your lockfile when you upgrade.
- `pnpm install --resolution-only` is gone. Its replacement, `pnpm peers check`, **exits with code 1** for missing or incompatible peers. Try it on pnpm 11 before editing CI.
- A global Node.js installed through pnpm can follow the project's version when you `cd` into a repo. Since 12.7, that works with `.nvmrc` and `.node-version` too.
- If you have Git dependencies, check the lockfile for old SSH URLs. Upgrading pnpm leaves those entries in place.
:::

One CI edit in [What's different in pnpm 12](https://pnpm.io/blog/whats-different-in-pnpm-12) looked straightforward:

```diff
- pnpm install --resolution-only
+ pnpm peers check
```

I tried both commands on a copy of this blog's `package.json`, `pnpm-workspace.yaml` and `pnpm-lock.yaml`. Same peer dependency issue, different results:

| Command | pnpm 11.29.1 | pnpm 12.29.0 |
|---|---|---|
| `pnpm install --resolution-only` | Warning, exit 0 | Unknown flag, exit 2 |
| `pnpm peers check` | Peer error, exit 1 | Peer error, exit 1 |

I could turn CI red on pnpm 11 just by changing the command.

## How can an install pass with an unmet peer?

[This blog's workflow](/en/blog/fast-ci-under-30-seconds/) runs `pnpm install --frozen-lockfile`. I ran it locally with pnpm 12.29.0. It installed 853 packages, and the SHA-256 hash of `pnpm-lock.yaml` was identical before and after the install.

Then I ran `pnpm peers check`:

```text
✕ unmet peer proxy-agent
  Installed: 6.5.0
  Wanted:
    >=8.0.1:
      @puppeteer/browsers@3.2.6
```

I don't have `proxy-agent` in `package.json`. Running `pnpm why proxy-agent` traced both paths back to Lighthouse CI:

```text
@lhci/cli
├── proxy-agent@6.5.0
└── lighthouse
    └── puppeteer-core
        └── @puppeteer/browsers@3.2.6
            └── proxy-agent@6.5.0
```

In the lockfile, `@puppeteer/browsers` marks `proxy-agent` as an **optional peer**. It can be absent. Here it's present at `6.5.0`, below the required `>=8.0.1`.

[`--frozen-lockfile`](https://pnpm.io/cli/install#--frozen-lockfile) requires pnpm to install from the lockfile without updating it. A lockfile can match `package.json` and still contain an incompatible peer. [`pnpm peers check`](https://pnpm.io/cli/peers) reads a lockfile specifically to find those problems.

There's a catch when you switch branches. By default, the command prefers the lockfile from the last install in `node_modules`. If I've just checked out a PR and want to check the file in Git before reinstalling, I run:

```sh
pnpm peers check --lockfile-only
```

If the old CI step only printed warnings, I'd run that on the main branch first to see what's already failing. For this blog I'd check whether a newer `@lhci/cli` has updated `proxy-agent` before forcing a version across the dependency tree with `overrides`.

## Two more places I'd check in CI

**Boolean flags.** Some scripts build a command like `pnpm install --frozen-lockfile "$FROZEN"`. I tested this in an empty project on pnpm 12.29.0. Passing either `true` or `false` as a separate argument gave me exit code 2. To keep the shell variable, add an equals sign:

```sh
pnpm install --frozen-lockfile="$FROZEN"
```

If CI always installs from the committed lockfile, `pnpm install --frozen-lockfile` is enough. To explicitly allow updates, use `pnpm install --no-frozen-lockfile`.

**Version pins.** I deliberately left the last `e` out of a setting in `pnpm-workspace.yaml`:

```yaml
minimumReleaseAg: 1440
```

With no pnpm pin in `package.json`, `install` warned me, suggested `minimumReleaseAge` and carried on. I left the YAML alone, added `"packageManager": "pnpm@12.29.0"` to `package.json` and ran it again. This time I got `ERR_PNPM_UNRECOGNIZED_WORKSPACE_SETTINGS`.

When the running version satisfies the project's pin, pnpm 12 treats an unknown key as an error. That explains how pinning pnpm can break CI on a line of YAML nobody has touched in months. The [migration guide](https://pnpm.io/migration-v11) also calls out `confirmModulesPurge`, a valid pnpm 11 setting that pnpm 12 dropped.

## Same lockfile format, so when should I expect a diff?

[pnpm 12.0](https://pnpm.io/blog/releases/12.0) is the stable Rust rewrite. The CLI itself runs without Node.js. I still need Node.js to run `astro build` for this blog. Both pnpm versions share a lockfile format and store, so I'd keep `pnpm-lock.yaml` rather than start from scratch.

There are two cases where I'd look closely at the diff the next time pnpm resolves dependencies.

### SSH on the laptop, HTTPS in CI

pnpm 11 could record a `git@github.com:…` URL in the lockfile because the developer who generated it had an SSH key. A runner with access over HTTPS alone couldn't clone the repo.

For GitHub, GitLab and Bitbucket, pnpm 12 separates the repository from the transport. For example, `github:owner/repo` and `git+ssh://git@github.com/owner/repo.git` both resolve through the same canonical GitHub HTTPS URL. Machines that need SSH can set up `url.<base>.insteadOf` in Git. The runner still needs access to private repos.

**Existing SSH entries stay put.** Run `pnpm update <package>` for the dependency in question and check both the URL and the commit SHA in the diff, especially if you're tracking a branch. Self-hosted Git servers keep the URL you supplied.

### How can workspace order change a peer?

Say `a` depends on `b`, and `b` depends on `a`. The peer resolver needs a stopping point to avoid walking in circles. If it stops at whichever package it sees twice, starting at `a` can give a different answer from starting at `b`.

In [issue #13865](https://github.com/pnpm/pnpm/issues/13865), the pnpm team reversed the order in which the resolver walked two branches of the same dependency graph. One order produced 11 nodes, the other 16. All five extra nodes had a `(w@2.0.0)` suffix, meaning they used version `2.0.0` of peer `w`.

pnpm 12 orders cycle members by package ID so it always breaks the cycle at the same spot. The first re-resolution can produce a one-time diff in entries with those suffixes under `snapshots` in the lockfile. A frozen install still uses the existing file as is.

:::advanced
The [pnpm team reports](https://pnpm.io/blog/releases/12.0) 2–3× faster peer resolution and about 25% less memory use in large workspaces with many cycles. This blog's install log said `resolution step is skipped`. Timing the whole CI job here would tell me very little about the new resolver.

On Linux, `packageImportMethod: auto` tries hardlinks before reflinks. On btrfs with a warm store, the pnpm team measured roughly half the time to populate `node_modules`. ext4 already used hardlinks, and macOS still tries cloning first. If you edit files inside `node_modules`, remember that a hardlink points to the same file in the store. On a filesystem with copy-on-write support, set `packageImportMethod: clone` to get a separate copy.
:::

## Switch Node.js versions with `cd`

Say your machine runs Node.js 24 and an older repo has `22` in `.nvmrc`. If you installed Node.js with `pnpm add -g node@24` and your shell finds pnpm's `node` first on `PATH`, here's what to expect:

```sh
node -v          # v24.x.x
cd legacy-app
node -v          # v22.x.x
```

The `node` command goes through a shim, a small program that picks a runtime based on the current directory. pnpm 12 supports `devEngines.runtime` in `package.json`. Since [12.7](https://pnpm.io/blog/releases/12.7), the shim also reads `.node-version` and `.nvmrc`. Within one directory, a runtime declaration in `package.json` wins, followed by `.node-version` and then `.nvmrc`.

If `node -v` still prints the old version, I'd run `command -v node` on macOS/Linux or `where.exe node` on Windows to see which executable the shell found. Installing pnpm 12 doesn't automatically replace the `node` supplied by nvm or fnm.

Package manager names have a new meaning too. To try Yarn 4 once, I'd use `pnx yarn@4 --version`. Running `pnpm add yarn@4` writes Yarn into `package.json` as the project's package manager. If you actually need the Classic `yarn` npm package as a dependency, give the source explicitly: `pnpm add yarn@npm:yarn@1.22.22`.

## How I'd upgrade from pnpm 11

First I'd run `pnpm peers check` on 11 and save the output for comparison. Then, from the workspace root:

```sh
pnpm self-update 12
pnpm --version
pnpm install
git diff -- package.json pnpm-workspace.yaml pnpm-lock.yaml
```

When the announcement came out, npm's `latest` tag still pointed to pnpm 11. On December 13, 2026, `pnpm view pnpm dist-tags --json` showed both `latest` and `latest-12` pointing to `12.29.0`. I'd still pass `12` to [`self-update`](https://pnpm.io/cli/self-update) to pick the major explicitly. If the repo already pins pnpm in `packageManager` or `devEngines.packageManager`, the command updates that pin too.

If you use `engineStrict`, check dependencies under optional packages as well. Say the app lists `adapter` in `optionalDependencies`, and `adapter` gets installed. It requires `parser` through regular `dependencies`. If `parser` needs a newer Node.js than you're running, pnpm 12 fails the install there. If `adapter` itself gets skipped, pnpm skips that branch too.

Finally, I'd rerun `pnpm install --frozen-lockfile` and build just as CI does. For this blog, the `pnpm peers check` output matched line for line across both versions. I'd handle `proxy-agent` in a separate PR so the reviewer can tell the pnpm upgrade apart from a Lighthouse CI dependency update.
