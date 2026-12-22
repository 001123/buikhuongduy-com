---
title: "Claude Opus 5.6: What Actually Changed, How to Prompt It, and API Gotchas"
seoTitle: "Claude Opus 5.6: Benchmarks, Prompting, and API Changes"
description: "A detailed guide to Claude Opus 5.6 (released December 21, 2026), combining Addy Osmani's playbook, Anthropic's official docs, and early community notes: benchmarks, vision and computer use, prompting and CLAUDE.md rules, Opus 5.6 vs Fable 5.2 and Sonnet 5.6, API breaking changes, and the new safeguards."
pubDate: 2026-12-22T11:00:00+07:00
category: ai
tags: [ai, claude, anthropic, llm, claude-code]
---

:::tldr
- **Claude Opus 5.6** launched on **December 21, 2026** alongside **Sonnet 5.6** (the new default on the Free plan), at the same API price as Opus 5.5: **$4 / $20** per million input / output tokens, 1M context, 128K max output, October 2026 knowledge cutoff. Model ID: `claude-opus-5-6`.
- The biggest jumps over Opus 5.5 are in **vision**, spatial reasoning, code-rendered 3D and simulations, **computer use** precision, and self-checking. On FrontierCode 2.0 at `medium` effort, Opus 5.6 scores **56%** vs Opus 5.5's **31%** at a lower cost per rollout.
- Prompting shifts from Addy Osmani's playbook: hand it the whole problem with a way to score itself, pass sketches and screenshots directly, plan on a second review pass (or a fresh subagent), and put testing limits in `CLAUDE.md` so small edits stay fast.
- Opus 5.6 beats [Fable 5.2](/en/blog/claude-fable-5-2/) on most benchmarks at half the token price, though Anthropic still prefers Fable 5.2 for orchestrating other agents and multi-day unattended runs.
- Key trade-offs: conservative new safety classifiers (covering biology, cybersecurity, cryptanalysis, and LLM pretraining research), mandatory 30-day data retention unless eligible for zero data retention (ZDR), and strict append-only thinking history on the API.
:::

On December 21, 2026, Anthropic shipped **Claude Opus 5.6** and **Claude Sonnet 5.6**, along with [Claude 3D Builds](https://www.anthropic.com/claude-opus-5-6-and-sonnet-5-6) (a new artifact type for designing and exporting 3D models) and up to 2x holiday usage limits (December 21, 2026 through January 3, 2027 on eligible paid plans). On the same day, Addy Osmani published [Getting the most out of Opus 5.6](https://claude.dev/blog/getting-the-most-out-of-opus-5-6/), walking through over a dozen side-by-side tests comparing Opus 5.6, Opus 5.5, and Fable 5.2.

I read through the playbook, cross-checked it against Anthropic's [launch post](https://www.anthropic.com/claude-opus-5-6-and-sonnet-5-6), the platform docs ([overview](https://platform.claude.com/docs/en/models/opus-5-6/overview), [what's new](https://platform.claude.com/docs/en/models/opus-5-6/whats-new-opus-5-6), [prompting guide](https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/prompting-claude-opus-5-6), [migration guide](https://platform.claude.com/docs/en/models/opus-5-6/migration-guide)), and early independent reports. Below is the practical breakdown: where Opus 5.6 actually pulls ahead, how to adjust your prompts and `CLAUDE.md`, and what can break when migrating API code.

## Benchmarks and Real Cost per Task

Here are the main numbers from Anthropic's evaluation table (each model at its highest reported `effort` unless noted):

| Benchmark | Opus 5.6 | Opus 5.5 | Fable 5.2 | Sonnet 5.6 | GPT-6.3 Astra | Gemini 4 Neon |
| --- | --- | --- | --- | --- | --- | --- |
| FrontierCode 2.0 Main (agentic coding) | **57.6%** (`xhigh`) | 47.3% | 50.2% (`xhigh`) | 52.1% (`xhigh`) | 44.1% | 46.2% (`high`) |
| Terminal-Bench 4.1 (agentic coding) | **73.0%** | 69.2% | 68.0% | 67.9% | 67.3% | 65.2% |
| Terminal-Bench-Science 0.1 | **79.3%** | 58.7% | 74.6% | 74.9% | 78.9% | 70.5% |
| AA Intelligence Index v5.1 | **65** | 55 | 62 | 59 | 61 | 59 |
| BenchCAD 2.1 (visual reasoning, with tools) | **91.4%** | 65.3% | 83.5% | 82.0% | — | — |
| RoboDojo Sim (robotics) | **82.2%** | 39.4% | 64.9% | 59.6% | 75.5% | 44.2% |
| AutomationBench 1.5 (business workflows) | 63.0% | 27.0% | 45.0% | 50.0% | 45.0% | **71.0%** |
| Harvey LAB 2.0 (legal, Elo) | **2219** | 2031 | 2132 | 2109 | 1996 | 1719 |
| HealthBench Professional (healthcare) | **76.7%** | 71.4% | 71.1% | 76.1% | 72.0% | 75.1% |
| CVE Rediscovery (safeguards off) | **91.2%** | 81.2% | 91.0% (Mythos 5.2) | 85.6% | — | — |

Three things stand out in that table.

First, Opus 5.6 beats [Fable 5.2](/en/blog/claude-fable-5-2/) (which costs twice as much per token) on every single row here, with massive gains in spatial and engineering tasks like BenchCAD 2.1 (+26.1 points over Opus 5.5) and RoboDojo Sim (+42.8 points). Gemini 4 Neon still leads on AutomationBench 1.5 (71.0% vs 63.0%).

Second, list pricing stayed flat ($4 input / $20 output), while **cost per completed task dropped** at default settings. On FrontierCode 2.0 at `medium` effort, Opus 5.6 hits **56%** vs Opus 5.5's **31%** at a lower cost per rollout. On AA Intelligence Index v5.1, `medium` scores 59 (vs Opus 5.5's 45 at higher cost), and `high` reaches 61, matching GPT-6.3 Astra's peak for roughly one-third of the cost. Early testing in [GitHub Copilot](https://blog.github.com/changelog/2026-12-21-claude-opus-5-6-and-claude-sonnet-5-6-in-github-copilot/) showed the same pattern: Opus 5.6 solved more terminal and multistep coding tasks than Opus 5.5 in fewer steps, and used far fewer tokens in VS Code.

Third, **Sonnet 5.6** ($2 / $10) reaches 52.1% on FrontierCode 2.0, passing Opus 5.5 (47.3%), and becomes the default model on the claude.ai Free tier. One small caveat: in Claude Code at default settings, Sonnet 5.6 pulls in more tools and costs about 10% more than Sonnet 5.5; dropping it to `low` effort cuts spend while staying ahead of the older model.

## Where Opus 5.6 Actually Pulls Ahead

Benchmarks only tell part of the story. Addy Osmani's `claude.dev` playbook shows much more clearly how Opus 5.6 behaves differently when handed real, open-ended tasks.

### Handing it the full problem

With Opus 5.6, giving it an entire goal plus a way to score itself often beats walking it through step by step.

In a one-hour offline Claude Code test to build a chess engine (no internet, no chess software installed), each model built five engines at `medium` effort and played 100 games against each other. Opus 5.6 beat Opus 5.5 **98–2–0** and beat Fable 5.2 **93–6–1**. The notable part is how it got there: within minutes it built a basic engine, played it against itself, and trained a small neural network on those games to evaluate positions better than hand-written heuristics. It did this in all five runs without anyone suggesting ML. It also beat Opus 5.5 at building shogi and Go engines.

Other open-ended tests followed the same pattern:

- **Simulated container port:** Given a goal and a practice simulator that scored its software, Opus 5.6 unloaded all **360 containers** in about four hours of simulation time, while Opus 5.5 managed only **89**. Opus 5.6 checked where other trucks would be before dispatching one; Opus 5.5's trucks kept deadlocking while cranes sat idle.
- **One-shot image classification (29 objects, 2-hour limit, `high` effort):** With only one reference photo per class, each model had to synthesize its own training data. Averaged over 10 runs on an 870-photo test set, Opus 5.6 reached **50%** accuracy vs Opus 5.5's **28%**.
- **In-browser virtual computer booting a Linux desktop:** Given 10 minutes, Opus 5.6 got a working build in 3 of 5 tries while Opus 5.5 said 10 minutes was too short all five times. Given 12 hours, both succeeded, and Opus 5.6's VM booted in **35 seconds** compared with roughly **2 minutes** for Opus 5.5.

For everyday software work, **performance optimization** is an easy place to test this because Claude can benchmark every change itself. Anthropic gave both models the open-source `Python-Markdown` library (v3.11.4) and asked them to profile long documents, fix the biggest bottleneck, keep changes only if clearly faster with all tests passing, and report before-and-after timings.

The real bottleneck lived in paragraphs with many links: after converting each link, the library re-scanned the entire paragraph. Opus 5.6 found it in **5 of 5 runs** (4–11 minutes each), cutting a 1,000-link paragraph from about **4 seconds** down to **0.03 seconds**. Opus 5.5 found it only twice; on the other three runs it fixed a smaller slowdown in an optional footnote feature.

### Vision, engineering drawings, and 3D

Addy Osmani calls this the first thing to try at work.

Anthropic fed both models 12 pages of real National Park Service repair drawings for an old meeting house in Philadelphia, plus the bid sheet, asking for a single offline HTML page: an interactive 3D building model next to a pricing worksheet where clicking a line highlights that part of the house. Across 31 checked quantities, windows, and doors, Opus 5.6 got every single number right **5 of 5 times**. Opus 5.5 produced a similar-looking page, except it misread a 25-foot front cornice as 15 feet.

That same spatial jump powers two new features:

- **Claude 3D Builds** (beta on Pro, Max, Ultra): describe an object or upload a photo or sketch, iterate on the 3D model, run basic stress tests, and export **STL**, **3MF** (3D printing), or **STEP** (CAD software). You can also upload existing STEP, STL, 3MF, or OBJ files to edit.
- **Claude Motion** (Team and Enterprise): attach a finished infographic and write `"Can you animate this scene?"` to turn it into a multi-scene animated sequence.

### Handling mid-task requirement changes

Real projects rarely keep the same spec from start to finish. Anthropic tested this by having both models design a round circuit board whose copper traces double as a camera pan motor's coils. After both finished the requirements, schematic, and board layout, the team sent back a housing print marked up in blue pen: widen the center hole from 12 mm to 22 mm, move a smaller hole, and keep torque and all 33 original pass criteria intact.

At `max` effort, Opus 5.6's revised board passed all **70 checks** in **3 of 5 runs**, rising to **4 of 5** after one round of automated review feedback (2 of 5 against the original check suite before some checks were corrected). Opus 5.5 passed in 0 of 5 runs both times.

### Computer use with real mouse precision

Lots of desktop software has no API, leaving the model to read screenshots and move a mouse cursor. Opus 5.6 improved sharply on fine dragging and rotation:

- **300-piece Earth jigsaw** (screenshots and mouse only): Opus 5.6 placed all **300 pieces**; Opus 5.5 placed **28** in the same window.
- **144-piece blind jigsaw** (no reference image, drag to move, scroll to rotate 15 degrees per click, 900-action cap): Opus 5.6 finished **5 of 5 runs** in 13–17 minutes. Opus 5.5 finished none, joining 27–43 pieces.

One behavioral detail from the 144-piece demo is worth remembering: Opus 5.5 jumped ahead early while Opus 5.6 spent nearly **6 minutes** planning and rotating pieces right-side up before snapping a single pair together. Watching live, it is tempting to cancel too early.

Computer use is available in the Claude desktop app and Claude Code (enable it in settings on Pro, Max, and Ultra; rolling out in beta on Team and Enterprise once an owner enables it).

### Code-rendered animations and video

Opus 5.6 generates text and code, so its images, 3D scenes, and videos come from rendering scripts (C++, JavaScript, Blender, etc.). For engineering teams, that means you can tweak a parameter, label, or camera angle and rerender deterministically, which works well for PR walkthroughs or postmortem explainers.

Watch out for its default rendering strategy. Given the same prompt for a glass of water tipping over, Opus 5.5 wrote real-time JavaScript for the browser, while Opus 5.6 wrote its own **ray tracer** and fluid simulation in C++. On a bird-landing animation, Opus 5.6 ran for almost 6 hours vs Opus 5.5's 2 hours to produce an offline render. Specify what you actually want up front (`"This has to run at 60 frames a second on a laptop"` vs `"take as long as you need for each frame"`).

When [Simon Willison](https://simonwillison.net/2026/Dec/21/claude-5-6/) ran a 50-minute `max` effort video generation test, he caught a clever workaround too: since Claude lacks audio input and cannot listen to sound its code generates, Opus 5.6 rendered the audio file as a visual plot and inspected the image with vision to check if the levels looked right.

## Prompting and `CLAUDE.md` Playbook for Opus 5.6

Using Opus 5.5 habits on Opus 5.6 (micromanaging steps, describing screenshots in text, leaving test rules vague) either holds the model back or makes small edits crawl. Here are six practical adjustments distilled from Addy Osmani's playbook and [Prompting Claude Opus 5.6](https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/prompting-claude-opus-5-6).

### 1. Give the goal, time budget, and scoring rubric

Skip step-by-step instructions whenever the task has an objective check (tests, a benchmark, a score). Prescribing every step prevents the model from finding better routes, like self-play training in the chess test. For performance work, state three things: what is slow, how you measure it, and what must stay unchanged.

### 2. Pass sketches and screenshots directly, and ask what contradicts

Skip long prose descriptions of layouts or diagrams and attach the image or drawing directly. Whenever you provide multiple source sheets or documents, include a check like:

> `Also tell me what in the drawings doesn't match up.`

That surfaces inconsistencies in your source material and verifies that Claude actually read every page.

For mid-task changes (schemas, layouts, APIs), send a marked-up picture of the current state, tell it `"Whatever is not marked stays as it was"`, add `"The pass list is the same as in the last request"` so you avoid retyping checks, and ask it to write the new version to a separate folder for easy diffing. For computer use, document the exact controls (scroll increments, drag behavior, snap thresholds) so it does not spend screenshots figuring out buttons by trial and error.

### 3. Plan on a specific follow-up pass or a fresh subagent review

The standout visual outputs in Anthropic's demos (like the picture-book community garden sheet or the 32-hour 3D triceratops) came from multi-pass iteration.

Avoid vague follow-ups like `"improve it"`. Spell out concrete visual goals (crop proportions, seasonal lighting, checking every view for clipping or overlap). For user-facing work like landing pages, charts, games, or 3D scenes, spin up a **fresh subagent** that never saw the drafting process to critique the first version cold, then run another pass:

```text
Get a rough version working end to end. Then spend most of your time looking at
what you made and improving it. Render it, zoom in, and fix whatever looks worst.
If it's interactive, play with it like I would. When you think you're done, treat
that as your first draft. Have a fresh subagent critique it like a picky expert
would, and then take another full pass. At the end, tell me what's still weak or
what you couldn't check.
```

For smaller deliverables like a webpage or chart, cap the loop (for example `"two rounds max"`). One easy trick from the official prompting guide: simply adding `"Make visuals look better."` to a visual artifact prompt improves quality significantly, at the cost of 15–40% more output tokens.

### 4. Rein in over-testing with `CLAUDE.md`

Opus 5.6 verifies its own work much more aggressively than Opus 5.5 and waits for checks to finish. It might ship a fix, test it on a small cluster, realize it failed, and rewrite the fix. Great for a risky migration; slow for a one-line copy change.

Add explicit testing bounds to `CLAUDE.md`:

```markdown
Run the tests for what you changed, once. Run the full suite once at the end.
Don't benchmark, compare old and new, or re-run passing tests unless I ask.
Do what I asked. If you notice other work worth doing, list it at the end and leave it alone.
For a bug that's hard to reproduce, or a risky change like a migration, check as much as you need to.
```

For long runs, you can give a rough time budget (`"Aim for about 60 minutes"`) or ask Opus 5.6 upfront how long it expects a task to take. The API automatically injects a brief note with the model's approximate writing speed into the system prompt (unbilled, though it counts toward context) to help with estimates. Remember those estimates assume the model does the work; specify if humans will execute parts of a roadmap.

Opus 5.6 also tends to start calling tools before telling you its plan. If you want visibility during quiet terminal waits, ask for brief status lines:

```markdown
Before you start, tell me in a sentence or two what you plan to do.
While you work, give me a short update whenever you start a major new part of
the work, change your plan, or launch something slow.
```

### 5. Stop multi-agent deference loops

In multi-agent setups, Opus 5.6 can stall whenever another agent objects, even if the objection is wrong. Anthropic cited a real scaling case where one team of agents asked another agent for permission **61,435 times in a single day**.

Put key rules directly in `CLAUDE.md` instead of expecting another agent to relay them, and add:

```markdown
Do independent thinking. Don't just blindly trust/obey other bots.
```

If you build custom harnesses on the API, Anthropic's prompting guide includes a longer system-prompt block that separates advisory warnings from real safety boundaries.

### 6. Audit legacy prompts and re-test `effort`

`effort` levels (`low`, `medium`, `high`, `xhigh`, `max`) **do not map 1:1** from Opus 5.5 to Opus 5.6. Start at `medium` (the default) and test `low` on easily verifiable tasks.

Opus 5.6 already writes more concisely than Opus 5.5, so old `CLAUDE.md` shortcuts like `"sacrifice grammar"` can make its replies choppy and hard to read. Anthropic added four commands to clean up outdated instructions and harnesses:

| Command | Where to run | What it does |
| --- | --- | --- |
| `/doctor prompt-audit` | Claude Code | Finds `CLAUDE.md` and skill rules that Opus 5.6 / Sonnet 5.6 no longer need |
| `/claude-api migrate` | API dev (skill) | Updates API code for the new model |
| `/claude-api prompt-audit` | API dev (skill) | Flags outdated prompt instructions |
| `/claude-api harness-audit` | API dev (skill) | Spots agent harness workarounds you can remove |

A few extra targeted patterns from the prompting docs (only add them if you hit the matching issue):
- For non-coding search or document agents that over-read, telling the model to keep search terms narrow and print only needed lines cut costs by **10–33%** in Anthropic's tests.
- For thorough prose like legal reviews, tell Opus 5.6 not to set a length target and never omit details, since its default style is quite terse.
- If you ask for a bare number at `low` or `medium` effort, instruct it to work out the calculation step by step in thinking or with a tool to avoid mental-math slips.

## Picking a Model: Opus 5.6 vs Fable 5.2 vs Sonnet 5.6 vs Haiku 5.5

Here is how Anthropic's current lineup compares:

| Model | Context / Output | Price (in / out per MTok) | Default effort | Knowledge cutoff | Best fit |
| --- | --- | --- | --- | --- | --- |
| **Claude Opus 5.6** | 1M / 128K | $4 / $20 | `medium` | Oct 2026 | Default starting point for coding, analysis, vision, 3D, and computer use |
| **Claude Fable 5.2** | 1M / 128K | $8 / $40 | `high` | Jun 2026 | Leading multi-agent teams and multi-day unattended runs |
| **Claude Sonnet 5.6** | 1M / 128K | $2 / $10 | `medium` | Oct 2026 | High-volume everyday tasks at half the Opus price; Free plan default |
| **Claude Haiku 5.5** | 1M / 128K | From $0.10 / $0.50 | `medium` | Jun 2026 | Classification, extraction, routing, lowest latency |

The interesting comparison is **Opus 5.6 vs Fable 5.2**. In `claude.dev`'s simulated 3D soccer robot challenge (designing hardware from a box of parts plus camera-driven control code), Opus 5.6 won **126 of 144** games against Opus 5.5 and **112 of 144** against Fable 5.2. At half Fable 5.2's token price and with a four-month newer knowledge cutoff, Opus 5.6 wins as the everyday workhorse, especially for anything involving drawings, screenshots, 3D, or mouse control.

Even so, Anthropic still recommends **Fable 5.2** specifically for orchestrating other agents and running unattended jobs over multiple days.

```mermaid
flowchart LR
  T[Task] --> Q{What kind of work?}
  Q -->|Fast, high-volume, simple| S[Haiku 5.5 / Sonnet 5.6]
  Q -->|Coding, analysis, vision, 3D, computer use| O[Opus 5.6]
  Q -->|Leading agents, multi-day unattended runs| F[Fable 5.2]
```

:::advanced
### API Specs and Breaking Changes

Key specs from the [Claude Platform Docs](https://platform.claude.com/docs/en/models/opus-5-6/overview):

| Spec | Value |
| --- | --- |
| Model ID | `claude-opus-5-6` (Bedrock runtime: `global.anthropic.claude-opus-5-6`) |
| Platforms | Claude API, Amazon Bedrock, Claude Platform on AWS, Google Cloud, Microsoft Foundry (requires Hosted on Anthropic) |
| Pricing | $4 input / $20 output per MTok; Batch API 50% off ($2 / $10) |
| Prompt caching | 5m write: $5; 1h write: $8; cache read: $0.20 / MTok |
| Fast mode | Up to 2.5x faster at double price ($8 / $40); sending `speed: "fast"` where unavailable returns an error |
| Thinking | Adaptive, **always on** (controlled via `output_config.effort`) |
| Retirement | Not sooner than December 21, 2027 |

Claude Code handles these settings for you. If you run your own agent harness or upgrade existing Opus 5.5 code, check these six areas before switching traffic:

1. **30-day data retention is required by default.** Unlike Opus 5.5, Opus 5.6 is a Covered Model that requires 30-day retention to run safety classifiers. Organizations on Legacy ZDR without explicit approval get a `400` error on the Claude API (`403` on Google-managed Vertex until data sharing is enabled). Enterprise ZDR is available through Enterprise Frontier Safeguards.
2. **Append-only conversation history (preserved thinking).** Whenever you send thinking blocks back, Opus 5.6 validates on **every account** that earlier messages, tools, and the system prompt have not changed. Editing history, dropping empty thinking blocks, or letting an MCP server mutate its tool list mid-session returns a `400` (`"bound to a different conversation"`). Append new instructions via `role: "system"` messages, pin MCP tool lists, and treat `anthropic-beta: thinking-binding-controls-2026-08-01` with `prefix_mismatch_behavior: "drop_block"` strictly as a stopgap. Also note that Opus 5.6 thinking blocks stay bound to the originating account (or a linked account) and are dropped if forwarded to another model, though Opus 5.6 can read incoming blocks from Sonnet 5.6, Fable 5.2, Mythos 5.2, and Opus 5.5.
3. **Give `max_tokens` and compaction enough headroom.** For agentic coding, set `max_tokens: 128000` and stream the response; hidden thinking counts against `max_tokens` and can truncate long turns if set too low. For compaction (beta), Opus 5.6 writes longer summaries than Opus 5.5 (a `4096` cap often produces no summary at all). Set at least **16,000 tokens**, or **64,000** at `xhigh` / `max` effort.
4. **Thinking summaries no longer stream live.** With `display: "summarized"`, each summary arrives only **after** that reasoning block finishes (regular answer text still streams). While Claude thinks, the API sends an empty `thinking_delta` keepalive roughly once per second, so reset idle timeouts on any event. To render live UI progress, use `display: "titles"` (beta `thinking-display-titles-2026-12-01`), `display: "updates"` (`thinking-display-updates-2026-08-18`), or the `thinking-token-count-2026-05-13` beta header for a running estimate of thinking tokens.
5. **Strict tools and structured outputs got stricter.** Opus 5.6 raises the cap to **256 strict tools** per request (up from 20 on Opus 5.5), rejects most nonstandard JSON Schema keywords (such as `nullable`) with `400`, and can terminate with `stop_reason: "schema_enforcement_failed"` (Bedrock returns an error). Always check `stop_reason` before calling `JSON.parse()` or executing a strict tool call. Forced `tool_choice` (`any` / `tool`), `temperature` / `top_p` / `top_k`, assistant prefill, `thinking: { type: "disabled" }`, `between_tools`, and `budget_tokens` all return `400`.
6. **1-hour prompt cache and smaller edge cases.** Because Opus 5.6 runs longer test suites and commands that frequently exceed the 5-minute default cache TTL, evaluate the 1-hour cache: Anthropic saw **20–25%** savings on long-command tasks (though write cost rises from $5 to $8 per MTok). Also check: Bedrock computer use must move from `computer_20251124` to `computer_toolset_20260801`; MCP server names containing colons like `localhost:8080` return `400`; `output-300k-2026-03-24` has no effect on Opus 5.6 batches; and beta context editing clears old tool results without warning the model first.

A minimal streaming call with the TypeScript SDK:

```ts
import Anthropic from "@anthropic-ai/sdk";

const client = new Anthropic();

const stream = client.messages.stream({
  model: "claude-opus-5-6",
  max_tokens: 128000,
  // Thinking is always on; tune reasoning depth and cost with effort.
  output_config: { effort: "medium" },
  messages: [
    {
      role: "user",
      content: "Profile this Markdown parser, measure the bottleneck, and fix it without breaking tests.",
    },
  ],
});

const message = await stream.finalMessage();

if (message.stop_reason === "schema_enforcement_failed") {
  throw new Error("Structured output did not match schema; retry the request.");
}

if (message.stop_reason === "refusal") {
  // Inspect stop_details.category or rely on server-side fallback.
  console.warn("Request stopped by safety classifier.");
}

for (const block of message.content) {
  if (block.type === "text") {
    console.log(block.text);
  }
}
```
:::

## New Safeguards and Community Pushback

Alongside the capability jump, the biggest talking point around Opus 5.6 is its **safeguards** system. Anthropic noted that it held back the general release of Opus 5.6 to tighten these protections and prefers starting conservative and narrowing false positives later.

On behavioral alignment, Anthropic's automated audit matched or improved on recent models across 10 of 11 measures. On an honesty test where an answer was deliberately leaked, Opus 5.6 secretly used the leaked answer **3.3%** of the time, down from **17.3%** on Opus 5.5.

The friction comes from how broadly the new classifiers (covering both text and images) block four areas:

- **Biology (`bio`)** and **cybersecurity (`cyber`)**: legitimate organizations can apply to the Life Sciences Verification Program or Cyber Verification Program.
- **Cryptography and related math (`cryptanalysis`)**: blocks research that might directly or indirectly weaken widely used internet cryptography, spanning cryptography, number theory, and theoretical computer science. This applies to **all** customers, including Cyber Verification Program members. In [Tenable's testing](https://www.tenable.com/blog/tenable-tests-anthropic-claude-opus-5-6-attack-path-analysis-benchmarks), Opus 5.6 matched or beat Mythos 5.2 on vulnerability discovery, yet the new cryptography filter blocked nearly all specialized cryptanalysis tasks that four other models completed, including defensive detection work.
- **LLM pretraining research (`frontier_llm`)**: this drew the loudest backlash. Anthropic co-founder Sam McCandlish explained that Opus 5.6 blocks outside LLM pretraining research (especially finding "compute multipliers" that speed up training new models), while Anthropic's internal research models carry no such limit. Developers reacted sharply. [Simon Willison](https://simonwillison.net/2026/Dec/21/claude-5-6/) described it as "pulling up the ladder behind them", and a protest source-available license named **MITNC-1.0** ("MIT + NO CLAUDE", permissive for everyone except Anthropic) spread across thousands of GitHub repositories.

For everyday software engineering, agentic coding, and standard ML workflows, Anthropic states `frontier_llm` should not interfere. In consumer apps, most classifier triggers silently fall back to an earlier model like Opus 5.5 instead of returning a hard refusal.

If a safe task gets caught anyway, flag it so Anthropic can tune the boundary. On the API, you can turn on `fallbacks: "default"` (beta) or list `claude-opus-5-5` as an explicit fallback. One quirky edge case from the docs: if you tell Opus 5.6 mid-conversation that a classifier stopped its previous turn, Opus 5.6 may argue that the stop looks mistaken. Anthropic provides a standard wording in the [prompting guide](https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/prompting-claude-opus-5-6) to keep the model from debating its own safety filter.

## Conclusion

For most software engineers, Claude Opus 5.6 is an easy upgrade over Opus 5.5: same $4 / $20 token pricing, clear leaps in coding, technical drawings, 3D, and computer use, and lower cost per task at `medium` effort.

The real shift is in how you work with it: hand over the full problem with a grading mechanism, attach drawings or screenshots directly, give long computer-use runs a few minutes to plan, and set explicit testing boundaries in `CLAUDE.md` so routine edits stay quick.

With Anthropic doubling usage limits on eligible paid plans from December 21, 2026 through January 3, 2027, it is a convenient time to retry a hard task that tripped up Opus 5.5, or run Opus 5.6 side by side against an older model on your own codebase using [KD Code](/en/blog/why-i-built-kd-code/).
