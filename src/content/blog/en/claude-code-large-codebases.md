---
title: "How Claude Code Works in Large Codebases: Anthropic's Article Explained"
seoTitle: "Claude Code in Large Codebases: Anthropic's Article Explained"
description: "An explainer of Anthropic's \"How Claude Code works in large codebases\": why Claude Code searches code itself instead of using an index, what the harness of CLAUDE.md, hooks, skills, plugins, MCP, LSP and subagents is, and the three configuration patterns successful teams share."
pubDate: 2026-12-05T00:30:00+07:00
category: ai
tags: [ai, agents, claude-code, developer-experience]
---

:::tldr
- Source: [How Claude Code works in large codebases: Best practices and where to start](https://claude.com/resources/articles/how-claude-code-works-in-large-codebases-best-practices-and-where-to-start), published by Anthropic on May 14, 2026, for engineering teams at large organizations.
- Claude Code **searches code itself** the way an engineer does: walking directories, reading files, running `grep`. There is no index, so nothing goes stale. The trade-off is that it needs to know where to start looking.
- The **harness** (everything around the model) shapes results as much as the model. It has 5 extension points: CLAUDE.md, hooks, skills, plugins and MCP. LSP and subagents round it out.
- Three patterns show up in successful rollouts: make the codebase **easy to navigate**, **review the config** as models change, and give **one person ownership**.
:::

Anthropic has a series called "Claude Code at scale" for teams running Claude Code at enterprise scale. The first article, [How Claude Code works in large codebases](https://claude.com/resources/articles/how-claude-code-works-in-large-codebases-best-practices-and-where-to-start), collects what their Applied AI team has seen in successful deployments.

"Large codebase" covers a lot of ground in the article: monorepos with millions of lines, legacy systems built over decades, dozens of microservices across separate repos, and languages people don't usually associate with AI coding, like C, C++, C#, Java and PHP. The article is an 18-minute read. Below are its main ideas in the same order, with my own explanations to make them easier to follow.

## How Claude Code finds code

Many AI coding tools use **RAG**: embed the whole codebase as vectors, then at query time retrieve the chunks closest to the question. That needs a pipeline running all the time to keep the index current.

The article names where this breaks. At large scale, the embedding pipeline can't keep up with a team that commits constantly. The index reflects the code as it was weeks, days or hours ago. Retrieval can return a function renamed two weeks ago, or a module deleted last sprint, with no sign that either is out of date.

Claude Code works differently. It navigates like an engineer: traversing the file system, reading files, using `grep` to find exactly what it needs, following references. It runs on the developer's machine and reads the code that is on disk right now. There is no index to build, maintain or upload to a server. The article calls this **agentic search**.

The cost: agentic search works best when Claude has enough starting context to **know where to look**. Ask it to find every instance of a vague pattern across a billion-line codebase and you hit the context window limit before the work begins. So search quality depends on how well the codebase is set up, and that is what the rest of the article covers.

## The harness matters as much as the model

The article calls out a common misconception: that Claude Code's capability is defined only by the model. Teams compare benchmarks and try models on test tasks. In practice, the ecosystem built around the model, the **harness**, affects results more than the model alone.

The harness has 5 extension points. The article stresses that **build order** matters, because each layer builds on the one before.

### 1. CLAUDE.md: build this first

Context files Claude reads automatically at the start of every session. The root file gives the big picture, and files in subdirectories give local conventions. This is what gives Claude enough knowledge of the codebase to do anything well.

Because they load in **every session**, whatever the task, they should only hold what applies broadly. Stuff too much in and performance drops.

### 2. Hooks: make the setup improve itself

Hooks are scripts that run at key moments in a session. Most teams think of them as a way to stop Claude from doing something wrong. The article argues their bigger value is **continuous improvement**:

- A hook at the **end of a session** has Claude reflect on what happened and propose CLAUDE.md updates while the context is still fresh.
- A hook at the **start of a session** loads team-specific context, so every developer gets the right setup for their module without configuring anything.

For automated checks like linting and formatting, hooks are **deterministic** and give more consistent results than counting on Claude to remember an instruction.

### 3. Skills: expertise on demand

A large codebase has dozens of task types, and no session needs all of that knowledge. Skills handle this through **progressive disclosure**: specialized workflows and domain knowledge are packaged separately and load only when the task calls for them. The article's examples: a security review skill loads when Claude assesses code for vulnerabilities, and a documentation skill loads when a code change needs the docs updated.

Skills can also be scoped to **paths**. A team that owns the payments service can bind its deployment skill to that directory, so it never loads when someone works elsewhere in the monorepo.

### 4. Plugins: distribute what works

In large codebases, good setups tend to stay tribal, known by a few people. A plugin bundles skills, hooks and MCP configuration into one installable package. A new engineer who installs it on day one gets the same context and capabilities as people who have used Claude for months. Updates roll out through organization-managed marketplaces.

The article's example: a large retailer built a skill connecting Claude to its internal analytics platform, so business analysts could pull performance data without leaving their workflow. They shipped it as a plugin before the broad rollout.

### 5. MCP servers: extend everything

MCP is how Claude connects to internal tools, data sources and APIs it can't otherwise reach. The most advanced teams built MCP servers that expose **structured search** as a tool Claude calls directly. Others connect Claude to internal docs, ticketing systems or analytics platforms.

### Plus: LSP

The Language Server Protocol is what powers "go to definition" and "find all references" in an IDE. Give it to Claude and Claude navigates **by symbol**: from a function call to its definition, tracing references across files, telling apart two identically named functions in different languages. Without LSP, Claude matches on text and can land on the wrong symbol.

The article describes an enterprise software company that rolled out LSP integrations org-wide **before** Claude Code, specifically to make C and C++ navigation reliable at scale. For multi-language codebases, the article calls this one of the highest-value investments.

### Plus: Subagents

A subagent is a separate Claude instance with its own context window. It takes a task, does the work, and returns only the final result to the main session. Once the harness is in place, some teams run a **read-only** subagent to map a subsystem and write its findings to a file, then let the main agent edit with the full picture.

### All seven in one table

| Component | What it is | When it loads | Best for |
| --- | --- | --- | --- |
| CLAUDE.md | Context file Claude reads automatically | Every session | Project conventions and shared knowledge |
| Hooks | Scripts that run at key moments | On events | Automating behavior, deterministic checks |
| Skills | Packaged instructions for a task type | On demand | Expertise reused across projects |
| Plugins | Bundles of skills, hooks, MCP config | Always, once installed | Distributing a setup across the org |
| LSP | Language-specific code intelligence | Always, once installed | Symbol navigation, especially across languages |
| MCP | Connections to outside tools and data | Always, once installed | Reaching internal systems |
| Subagents | Separate Claude instances for one task | When invoked | Splitting exploration from editing, parallel work |

The article adds a note: LSP is accessed through the plugin layer, and subagents are a delegation capability, separate from the configured extension points above.

## Three patterns from successful deployments

The exact setup depends heavily on how each codebase is structured. Still, the article saw three patterns again and again.

### Pattern 1: make the codebase navigable

How much Claude can help is bounded by how well it finds the right context. Load too much into every session and performance drops. Load too little and Claude navigates blind. The most effective teams invest early in making the codebase legible to Claude:

- **Lean, layered CLAUDE.md files.** Claude loads them additively as it moves down the tree. The root file should hold pointers and critical gotchas only. Everything else drifts into noise.
- **Start Claude in a subdirectory instead of the repo root.** It feels backwards in a monorepo, but Claude walks up the tree and loads every CLAUDE.md along the way, so root context is never lost.
- **Test and lint commands per subdirectory.** Running the full suite after changing one service causes timeouts and wastes context on unrelated output. Subdirectory CLAUDE.md files should list the commands for that part. In compiled-language monorepos with deep cross-directory dependencies this is harder and may need project-specific build config.
- **Exclude generated files, build output and third-party code.** Commit `permissions.deny` rules in `.claude/settings.json` so the whole team gets the same setup without configuring anything. People who work on the code generators themselves can override it in local settings without affecting anyone else.
- **A codebase map when the folder structure doesn't explain itself.** A small markdown file at the root, one line per top-level folder, gives Claude a table of contents to scan before opening files. With hundreds of top-level folders, layer it: the root file covers the top level only, and subdirectory CLAUDE.md files cover the next. In simple cases, `@`-mentioning the right files or folders does the same job.
- **Run LSP so Claude searches by symbol instead of by string.** Grepping a common function name can return thousands of hits, and Claude burns context opening files to filter them. LSP returns only references to that exact symbol, so the filtering happens before Claude reads anything. You need the code intelligence plugin for your language and the matching language server binary.

The article admits the limits: for codebases with hundreds of thousands of folders and millions of files, or legacy systems not on git, even layered CLAUDE.md files can fall short. Anthropic plans to cover those cases later in the series.

### Pattern 2: review CLAUDE.md as models change

This is the part I see discussed least. Instructions written for today's model can **hold back** the next one.

The article's example: a CLAUDE.md rule that splits every refactor into single-file changes. It helped an older model stay on track, and it would stop a newer model from making the coordinated cross-file edits it now handles well.

Skills and hooks built to work around limits in the model, or in Claude Code itself, age the same way. The article mentions a hook that intercepted every file write to enforce `p4 edit` in a Perforce codebase. Once Claude Code added a native Perforce mode, the hook was dead weight.

The advice: do a real configuration review **every three to six months**, and whenever results seem to plateau after a major model release.

### Pattern 3: assign ownership of Claude Code

Technical configuration alone doesn't drive adoption. The organizations that got it right invested in the organizational layer too.

The rollouts that spread fastest had infrastructure in place **before broad access**. A small team, sometimes one person, wired up the tooling so Claude already fit developer workflows the first time people touched it. At one company, a couple of engineers built a suite of plugins and MCPs that were ready on day one. At another, a whole team dedicated to AI coding tools had the infrastructure ready before rollout. In both cases, developers were productive from their first session, and adoption spread from there.

These teams usually sit under developer experience or developer productivity. An emerging role is the **agent manager**: half PM, half engineer, dedicated to managing the Claude Code ecosystem. Without a dedicated team, the minimum is a **DRI** (directly responsible individual) with authority over settings, permission policy, the plugin marketplace and CLAUDE.md conventions, and the job of keeping them current.

Bottom-up adoption creates enthusiasm, but it fragments without someone collecting what works. Without that person, knowledge stays tribal and adoption plateaus.

In large organizations, especially regulated ones, governance questions come up early: who controls which skills and plugins are available, how to stop thousands of engineers from rebuilding the same thing, how to make sure AI-written code goes through the same review as human-written code. The article suggests starting with an approved set of skills, required code review and limited access, then widening as confidence grows. The smoothest rollouts formed cross-functional groups early, with engineering, information security and governance setting requirements and a roadmap together.

## When this advice needs adjusting

Claude Code is designed for conventional software environments: engineers are the main contributors, the repo uses Git, and code follows standard folder structures. Most large codebases fit. Game engines with large binary assets, unusual version control, or non-engineers contributing code will need extra configuration.

:::advanced
### What the article's ideas look like in config files

This section is my own illustration for a made-up monorepo, to make things concrete. The article itself has no code.

**Layered CLAUDE.md.** The root file holds a map and shared gotchas, and the service folder has its own commands:

```md
<!-- CLAUDE.md (repo root) -->
- services/: one folder per backend service, each has its own CLAUDE.md
- web/: Next.js app
- Never edit files under generated/; run `pnpm codegen` instead.
```

```md
<!-- services/payments/CLAUDE.md -->
- Test: `pnpm --filter payments test` (not the root suite)
- Money is integer cents; never use floats.
```

Start Claude Code in `services/payments/` and it still loads the root file, because it walks up the tree.

**Excluding generated files with `permissions.deny`**, committed in `.claude/settings.json`:

```json
{
  "permissions": {
    "deny": ["Read(./dist/**)", "Read(./generated/**)", "Read(./vendor/**)"]
  }
}
```

**A deterministic format hook**: run Prettier on the edited file after every `Edit` or `Write`. The hook gets JSON on stdin, and the file path is at `tool_input.file_path`.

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

Compared with writing "remember to run Prettier" in CLAUDE.md, this hook never forgets and costs zero lines of context.

### Why grep falls short in a large codebase

Say the repo has a translation function called `t`. Grepping for `t(` returns every call to every function named `t`, every variable named `t` that gets called, and matches inside comments. If the frontend and backend each have their own `t`, Claude has to open file after file to work out which call belongs to which. A language server's "Find All References" knows right away, because it understands imports and types.
:::

## My takeaway

What stuck with me most: how well an agent works depends more on **preparing context** than on which model you pick. And that preparation needs maintenance like code does: keep it lean and layered, give someone ownership, and clean it up when models change.

The original has a diagram of the extension layers and a fuller comparison table (including the most common mistakes with each component), and it is worth reading in full: [How Claude Code works in large codebases](https://claude.com/resources/articles/how-claude-code-works-in-large-codebases-best-practices-and-where-to-start).
