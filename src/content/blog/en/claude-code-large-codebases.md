---
title: "Claude Code in Large Codebases: Holding Anthropic's Advice Up to My Own Repos"
seoTitle: "Claude Code in Large Codebases, Checked on Real Repos"
description: "Anthropic wrote about how Claude Code works in large codebases: agentic search instead of an index, and a harness (CLAUDE.md, hooks, skills, MCP, LSP, subagents) that matters as much as the model. I held each idea up to two real repos of mine: this site and the KD Code extension."
pubDate: 2026-12-05T00:30:00+07:00
category: ai
tags: [ai, agents, claude-code, developer-experience]
---

:::tldr
- Source: Anthropic's [How Claude Code works in large codebases](https://claude.com/resources/articles/how-claude-code-works-in-large-codebases-best-practices-and-where-to-start) (May 14, 2026). Two main ideas: Claude Code **finds code itself** with `grep` and file reads instead of a prebuilt index, and the **harness around the model** decides the outcome as much as the model does.
- The harness is CLAUDE.md, hooks, skills, plugins and MCP, plus LSP and subagents. Build order matters: context files first, everything else after.
- My repos: both have a **context file** (`AGENTS.md`), KD Code has a **skill pinned in a lockfile**, and **neither has a hook**. Every hard check lives in CI.
- The clearest case for LSP: in KD Code, `grep` for `t(` returns **895 hits in 79 files**, and those are two different `t` functions. A language server can tell them apart. `grep` can't.
- What I'll do next: add hooks for two rules that get forgotten, move the blog style rules into a skill, and review the context files every 3 months.
:::

Back in May, Anthropic published [How Claude Code works in large codebases: Best practices and where to start](https://claude.com/resources/articles/how-claude-code-works-in-large-codebases-best-practices-and-where-to-start). It is written for enterprise engineering teams: multi-million-line monorepos, decades-old legacy systems, thousands of developers.

My repos are much smaller. KD Code has 154 TypeScript files, about 33 thousand lines in `src/`. This site is smaller still. But almost every idea in the article still applied, because the root problem is the same: an agent only does good work when it finds the right context, and someone has to set that context up.

So this post doesn't re-summarize the article. I took each idea, checked it against two real repos, and wrote down what is already there, what is missing, and what I plan to fix.

## The agent searches, no index needed

Many AI coding tools use RAG: embed the whole codebase as vectors and retrieve the nearest chunks at query time. The article names the weak spot. With a busy team, the embedding pipeline can't keep up with commits. The index hands back a function renamed two weeks ago, or a module deleted last sprint, with no hint that it is stale.

Claude Code works like an engineer: it walks directories, reads files, runs `grep`, follows imports. It runs on the developer's machine and reads the code that is on disk right now. There is no index to go stale.

I see this clearly in KD Code. The repo uses release-please, every `feat`/`fix` PR ships a release, and agents write most of the code. It changes faster than any index I would bother to rebuild.

The article is upfront about the cost: the agent needs to **know where to start looking**. Ask a vague question across a huge codebase and the context window fills up before any work happens. That is why the rest of the article is about the harness.

## The harness: everything around the model

The article calls the setup around the model the **harness**, and argues it shapes how well Claude Code performs more than the model alone. I agree. People like to compare models on benchmarks, but a benchmark doesn't know your repo's rules, which test command to run, or which files are generated. That knowledge has to live in the harness.

Here is each component next to my two repos:

| Component | Used for | This site | KD Code |
| --- | --- | --- | --- |
| CLAUDE.md / AGENTS.md | Context loaded every session | `AGENTS.md`, 50 lines | `AGENTS.md`, 35 lines |
| Hooks | Enforcing rules with scripts | None yet | None yet |
| Skills | Knowledge loaded on demand | None yet | `effect-ts`, pinned in `skills-lock.json` |
| Plugins | Packaging a setup to share | — | — |
| MCP | Connecting to outside tools and data | — | The extension passes `kdCode.mcpServers` into every agent session |
| LSP | Searching by symbol | — | Attaching language server problems to a prompt with `@` |
| Subagents | Splitting exploration from editing | Many threads in parallel | Best-of-N in git worktrees |

Row by row.

### Context files: I use AGENTS.md

The article talks about `CLAUDE.md`. Both my repos use `AGENTS.md`, because I run Claude, Codex, OpenCode and a few other agents side by side and want one file for all of them. Claude Code now [reads `AGENTS.md` when a repo has no `CLAUDE.md`](https://www.infoworld.com/article/4224410/claude-code-now-also-accepts-instructions-in-openais-agents-md-format.html), so I don't have to keep two copies.

The advice I found most useful: the root file should hold **pointers and critical gotchas only**, and everything else drifts into noise. KD Code's `AGENTS.md` does this fairly well. Here is the part about Effect:

```md
Before writing any Effect code, first read `node_modules/effect/AGENTS.md`
**completely**, and follow the links in the file when required.
```

The file doesn't explain Effect. It points. The real docs live in `node_modules`, match the installed version, and only get read when the agent is about to write Effect code. This is where agentic search pays off: I just have to put up the signpost.

This site's `AGENTS.md` has a problem. About 17 of its 50 lines are blog style rules: no em dashes, no "not X, but Y" constructions, say "mình" in Vietnamese. Good rules, but they load into **every session**, even when the agent is fixing one line of CSS. By the article's logic, that section should leave the root file.

### Hooks: the part I'm missing

Neither repo has a hook. Every hard check lives in CI: KD Code runs `npm run check` (format, typecheck, tests), and this site blocks any PR where a page drops below a Lighthouse score of 100.

CI catches problems, but late. The agent opens a PR, CI goes red, then it fixes things. The article points out that hooks enforce rules **deterministically**, which is more reliable than counting on the agent to remember an instruction. Reading my two `AGENTS.md` files again, two "remember to do this" rules stand out:

- KD Code: "run `npm run format` before finishing".
- This site: "no em dashes in blog prose".

A script does both better than a language model. A `PostToolUse` hook runs after every file edit, so the problem gets fixed in the same turn. The exact config is in the **Advanced** section.

The article also suggests a use of hooks I hadn't considered: a hook at the **end of a session** that has the agent reflect and propose updates to the context file while everything is still fresh. That turns the harness into something that improves itself, beyond just blocking mistakes.

### Skills: knowledge on demand

Skills fix exactly the problem with context files: specialized knowledge loads only when the task needs it. KD Code has one skill, `effect-ts`, pulled from the `Effect-TS/skills` repo and pinned with a hash in `skills-lock.json`. The skill lives in `.agents/skills/`, and `.claude/skills/effect-ts` is a symlink to it, so Claude and the other agents share one copy.

For this site, the blog style rules above are the first candidate for a skill: the agent loads them only when writing or editing a post in `src/content/blog/`.

### Plugins: not needed yet, but I see why they exist

A plugin bundles skills, hooks and MCP config into one installable package, so a new engineer gets the same setup as everyone else on day one. I work alone, so I don't need one yet. `skills-lock.json` is a small version of the same idea: what works is written down and reproducible, instead of living in one person's head.

### MCP: reaching outside the repo

KD Code has a `kdCode.mcpServers` setting. The extension reads it and passes the MCP server list into every new ACP session, so whichever agent is plugged in gets the same tools. The setting is machine-scoped only, so a cloned repo can't declare MCP servers that run on your machine.

### LSP: the clearest example I found

The article says that grepping a common function name in a large codebase returns thousands of hits, and the agent burns context opening files to filter them. LSP returns only the references to the same symbol.

I tried it on KD Code. UI strings go through a function called `t`:

```bash
$ grep -roE '\bt\(' src | wc -l
895
$ grep -rlE '\bt\(' src | wc -l
79
```

895 hits in 79 files. But those are **two different `t` functions**: the extension host uses `t()` from `src/i18n.ts`, and the webviews use the `t` from `useL10n()`. `src/ui/` alone accounts for 624 hits. Ask an agent to "change the signature of the host's `t`" with only `grep`, and it has to filter out the roughly 270 hits outside `src/ui/` itself. The language server's "Find All References" gives that list directly.

KD Code already covers half of this: type `@` in the chat box to attach problems from VS Code's language servers to the prompt. The other half is letting the agent call "go to definition" and "find references" on its own. For Claude Code, that means installing the TypeScript code intelligence plugin and the matching language server binary. I haven't turned it on yet, and it is next on my list.

### Subagents: exploring apart from editing

A subagent is a separate Claude instance with its own context window that returns only its result. The article describes teams that run a read-only subagent to map a subsystem and write the findings to a file, then let the main agent edit with the full picture.

I work in a rougher version of this. When I [rebuilt this site in 3 days](/en/blog/revamping-my-site-with-ai-agents/), each task was its own Claude Code thread, running in parallel. And in KD Code, [Best-of-N](/en/blog/why-i-built-kd-code/) sends one prompt to several agents, each in its own git worktree. Same idea in both: every agent gets a clean context, and I only look at results.

## Context files expire too

This is the part I rarely see discussed: rules written for today's model can hold back tomorrow's. The article's example is a rule that splits every refactor into single-file changes. It helped an older model stay on track, and it would stop a newer one from making the coordinated cross-file edits it now handles well.

KD Code's `AGENTS.md` has a line like that:

```md
`@types/vscode` must not be newer than `engines.vscode`;
it stays on 1.120 because 1.123 was never published.
```

It is correct and needed today. But it is tied to one specific event, and it becomes wrong the moment a newer `@types/vscode` ships. If nobody cleans it up, agents will keep following a rule whose reason is gone.

The article suggests a configuration review **every three to six months**, and whenever results plateau after a major model release. I'll go with three months, since my repos move fast.

## Who owns it

The last part of the article is about organization. The rollouts that spread fastest had one person or a small team set up the tooling before opening it to everyone. The minimum is one directly responsible individual (DRI) for the Claude Code setup: permissions, plugins, context file conventions.

In my personal repos, that person is me. On a team, I think it should be assigned as clearly as keeping CI green. Otherwise everyone writes their own prompts, and the good lessons stay in a few people's heads.

:::advanced
### The two hooks I plan to add

Both are `PostToolUse` hooks that run after the agent uses `Edit` or `Write`. The hook gets JSON on stdin, and the file path is at `tool_input.file_path`.

KD Code, `.claude/settings.json`: format the file that was just edited, no reminder needed.

```json
{
  "hooks": {
    "PostToolUse": [
      {
        "matcher": "Edit|Write",
        "hooks": [
          {
            "type": "command",
            "command": "jq -r '.tool_input.file_path' | xargs npx prettier --write --ignore-unknown"
          }
        ]
      }
    ]
  }
}
```

This site: block em dashes between words in blog posts. For `PostToolUse`, exit code `2` sends stderr back to the agent, so it sees the offending line and fixes it in the same turn. The script is registered the same way as the hook above, with `command` set to `"$CLAUDE_PROJECT_DIR"/.claude/hooks/no-em-dash.sh`.

```bash
#!/usr/bin/env bash
# .claude/hooks/no-em-dash.sh
export LC_ALL=C.UTF-8 # grep -P needs a UTF-8 locale for \x{2014}
f=$(jq -r '.tool_input.file_path')
case "$f" in
  *src/content/blog/*.md)
    # U+2014 between two words; table cells holding a lone dash are fine.
    if grep -nP '\w \x{2014} \w' "$f" >&2; then
      echo "Em dash in prose: split the sentence or use a comma, colon or parentheses." >&2
      exit 2
    fi ;;
esac
exit 0
```

I wrote `\x{2014}` instead of the actual character so the script itself doesn't break the rule it checks. On Windows, `jq` installs through Scoop.

### Keeping generated files out of search

The article suggests committing `permissions.deny` rules in `.claude/settings.json` so the agent skips build output and generated files. For this site, that means the build folder, generated types and Lighthouse reports:

```json
{
  "permissions": {
    "deny": ["Read(./dist/**)", "Read(./.astro/**)", "Read(./.lighthouseci/**)"]
  }
}
```

`.lighthouseci/` matters most: every Lighthouse CI run writes several very large JSON reports. One stray `grep` through them wastes a lot of context.

### Moving the style rules into a skill

The "Blog Writing Style" section of `AGENTS.md` will move to `.claude/skills/blog-writing/SKILL.md`. The `description` field in the frontmatter decides when the skill loads, so it will say "use when writing or editing files in `src/content/blog/`". The root file keeps one line pointing to the skill.

Codex and OpenCode don't read `.claude/skills/`. So I'll copy what KD Code does: keep the skill in `.agents/skills/` and symlink it into `.claude/skills/`.
:::

## A short answer when someone asks about AI in the development process

After working through this, my answer got shorter:

> The model writes the code, but the quality comes from the harness around it: context files point the way, hooks and CI enforce the rules, skills load knowledge when needed, and LSP and MCP let the agent see the right things. My job is to build and maintain that harness, then review the results.

The original is an 18-minute read with a full comparison table of the components, and it is worth reading in full: [How Claude Code works in large codebases](https://claude.com/resources/articles/how-claude-code-works-in-large-codebases-best-practices-and-where-to-start).

The first draft of this post was written by Claude Code inside this site's repo, following the same `AGENTS.md` mentioned above. I read it and signed off before publishing.
