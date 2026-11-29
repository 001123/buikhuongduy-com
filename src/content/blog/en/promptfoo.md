---
title: "Promptfoo: Write Tests for Your Prompts Instead of Tweaking and Guessing"
seoTitle: "Promptfoo: Testing and Red Teaming LLM Apps"
description: "Promptfoo is an open-source (MIT) CLI for evaluating prompts, comparing models, and red teaming LLM apps. A quick look at how it works, a sample config, and when it is worth adding."
pubDate: 2026-11-29T14:30:00+07:00
category: ai
tags: [ai, llm, testing, evals, security, promptfoo]
---

:::tldr
- **[Promptfoo](https://www.promptfoo.dev/)** is an open-source (MIT) CLI and library for **testing prompts, comparing models**, and **red teaming** LLM apps.
- You write one `promptfooconfig.yaml`: which prompts, which models, which test cases, and what each output must satisfy. Run `promptfoo eval` and you get a comparison table.
- The red team mode generates attack inputs (jailbreaks, prompt injection, data leaks...) across **50+ vulnerability types**.
- It runs in CI. Promptfoo is now part of OpenAI, but it stays open source and works with Claude, Gemini, Ollama, and others.
:::

Building apps on top of an LLM, I keep falling into the same loop: tweak the prompt, try a few inputs, looks fine, ship. A few days later some other case breaks and nobody knows when it started. Switching to a cheaper model is the same story. Without numbers, you are guessing.

Promptfoo fixes exactly that. It gives prompts tests, the same way unit tests cover code.

## How it works

The idea is simple: **prompts × models × test cases**. Promptfoo runs every combination, grades each output against the checks you define, and lays the results out as a matrix.

The fastest start is the built-in example:

```bash
npx promptfoo@latest init --example getting-started
cd getting-started
npx promptfoo@latest eval
npx promptfoo@latest view
```

`view` opens a local web page. Each row is a test case, each column is a prompt + model pair, and failing cells are red. You can see at a glance which model does better on which case.

## A sample config

Say I want to compare two models for summarizing blog posts:

```yaml
prompts:
  - "Summarize this post in 2 sentences: {{article}}"

providers:
  - anthropic:messages:claude-sonnet-5-5
  - openai:gpt-6-luna

tests:
  - vars:
      article: file://posts/why-i-chose-astro.md
    assert:
      - type: icontains
        value: astro
      - type: javascript
        value: output.split(".").length <= 3
      - type: llm-rubric
        value: "Captures the main points without making things up"
      - type: cost
        threshold: 0.002
```

The assertion types I find most useful:

- **Hard checks**: `contains`, `equals`, `regex`, `is-json`. Cheap, fast, no extra model call.
- **Custom code**: `javascript` or `python`, returning true/false or a score.
- **Model-graded**: `llm-rubric` asks another LLM to grade against criteria written in plain language. Good for free-form output like summaries or chat replies.
- **Cost and latency**: `cost`, `latency`. If a cheaper model still passes everything, you can switch with confidence.

Promptfoo supports 60+ providers: OpenAI, Anthropic, Google, Bedrock, Azure, local models via Ollama, or your own app's HTTP API.

## Red teaming: attack your own app

This is what sets Promptfoo apart from a plain eval tool. Run:

```bash
npx promptfoo@latest redteam setup
```

A web page asks what your app does (the **Purpose** field) and where its endpoint is, then lets you pick:

- **Plugins**: the kinds of failures to look for, such as prompt injection, PII leaks, harmful content, or broken access control.
- **Strategies**: how attack inputs get wrapped, such as multi-turn conversations or encodings that slip past filters.

Then `promptfoo redteam run` generates a batch of attacks tailored to your app, fires them, grades the responses, and produces a report ranked by risk. Presets map to OWASP LLM Top 10 and NIST.

For apps with RAG or agents that call tools, this is the part I would try first. Failures like "a user hides instructions in a document and the agent follows them" are hard to cover by hand.

## Putting it in CI

Evals only pay off when they run often. There is an official GitHub Action, and `promptfoo eval` exits with code `100` when any test fails, so it fits into any pipeline. Every PR that touches a prompt gets a before/after comparison.

Outputs are cached, so rerunning the same tests does not cost you another round of API calls.

## Things to know

- **"Runs locally"** means the tool and the results live on your machine. Prompts still go to whatever provider you choose, and `llm-rubric` costs an extra model call.
- Red teaming uses an OpenAI model to generate attacks by default. You can point that at a different provider in the config.
- Promptfoo [joined OpenAI](https://openai.com/index/openai-to-acquire-promptfoo/) in 2026. According to the README, the project stays open source under the MIT license.

## When to use it

If your app calls an LLM in one small place, a few manual checks are enough. Once prompts grow branches, once you are weighing a model switch to cut costs, or once real users can type anything into your app, it is time for Promptfoo.

For developers building AI apps, I think this is a skill worth having: measuring prompts with numbers instead of gut feel. If that way of working interests you, see [What is AI-Native](/en/blog/what-is-ai-native/).

Docs: [promptfoo.dev/docs](https://www.promptfoo.dev/docs/intro/) · Source: [github.com/promptfoo/promptfoo](https://github.com/promptfoo/promptfoo)
