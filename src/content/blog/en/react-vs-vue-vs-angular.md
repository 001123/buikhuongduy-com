---
title: "React vs Vue vs Angular in late 2026: choosing a framework when you have AI"
seoTitle: "React vs Vue vs Angular in 2026: which should you pick?"
description: "React 19.3, Vue 3.5 (and 3.6 RC) and Angular 22 compared with the same component, built and measured. What each one is good at, how AI agents perform on each, and how to use AI to compare them on your own problem."
pubDate: 2026-12-22T17:30:00+07:00
category: react
tags: [react, vue, angular, ai, agents, comparison]
---

:::tldr
- Latest stable versions on December 22, 2026: **React 19.3.1**, **Vue 3.5.48**, **Angular 22.3.4**. Vue 3.6 with Vapor Mode is still an RC.
- **React** wins on ecosystem, Server Components and knowledge you can reuse in React Native. In return, you make a lot of choices yourself.
- **Vue** needed little code and had the smallest stable bundle of my three builds: 25.5 kB of gzipped JS, against 35.9 kB for Angular and 67.5 kB for React.
- **Angular** ships with a router, forms, HTTP, DI and testing. Each major is now supported for 24 months. It suits large teams and long-lived apps.
- Of the two AI benchmarks I read, one found Angular more expensive than Nuxt and Next.js, and the other found Angular and React nearly equal. That is too little to pick a framework for AI reasons alone.
- What AI changes most is **how you compare**: have an agent build the same screen in all three, then measure it and read the diffs yourself.
:::

I have worked with all three. Angular with Cordova for a sales app, Vue for a drag-and-drop ads manager at Hello Health, and React with Next.js ever since. So I am slow to answer "which one should I learn?". It depends on the team and the product.

In late 2026 the question has a second half. If agents write most of the code, does the framework still matter as much?

To get real numbers, I had an agent build the same component on the latest version of each, run production builds, try them in Chromium and measure the bundles.

## Latest versions as of December 22, 2026

| | React | Vue | Angular |
| --- | --- | --- | --- |
| Stable | 19.3.1 (Oct 14, 2026) | 3.5.48 (Dec 18, 2026) | 22.3.4 (Dec 17, 2026) |
| Coming next | canary | 3.6.0-rc.20 | 22.4.0-next.2 |
| What it is | UI library | Framework you can adopt in pieces | Full framework |
| UI written in | JSX | Templates in `.vue` files (JSX supported) | HTML templates |
| UI updates | Re-render, then diff the Virtual DOM | Reactivity + Virtual DOM | Signals + OnPush |
| Router, forms, HTTP | Pick your own | Official router and Pinia, pick the rest | Built in |
| Usual full-stack option | Next.js 16 | Nuxt 4 | Angular SSR |

The version numbers come straight from npm. If you are reading this a few months later, run `npm view react version` (same for `vue` and `@angular/core`) and check again.

## The same search box, three times

The component has an input, a list filtered by that input, and a result count. It is small, but it shows each framework's character.

React: state is a plain variable, and the whole function runs again on every keystroke.

```tsx
import { useState } from 'react';

const products = ['Keyboard', 'Mouse', 'Monitor', 'Webcam'];

export default function App() {
  const [query, setQuery] = useState('');
  const visible = products.filter((name) =>
    name.toLowerCase().includes(query.toLowerCase()),
  );

  return (
    <>
      <input
        aria-label="Search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <p>{visible.length} results</p>
      <ul>
        {visible.map((name) => (
          <li key={name}>{name}</li>
        ))}
      </ul>
    </>
  );
}
```

Vue: `computed` knows it depends on `query`. `v-model` connects the input to the state.

```vue
<script setup lang="ts">
import { computed, ref } from 'vue';

const products = ['Keyboard', 'Mouse', 'Monitor', 'Webcam'];

const query = ref('');
const visible = computed(() =>
  products.filter((name) =>
    name.toLowerCase().includes(query.value.toLowerCase()),
  ),
);
</script>

<template>
  <input v-model="query" aria-label="Search" />
  <p>{{ visible.length }} results</p>
  <ul>
    <li v-for="name in visible" :key="name">{{ name }}</li>
  </ul>
</template>
```

Angular 22: signals, `@for` control flow in the template, and Signal Forms, which became stable in version 22.

```ts
import { Component, computed, signal } from '@angular/core';
import { FormField, form } from '@angular/forms/signals';

const products = ['Keyboard', 'Mouse', 'Monitor', 'Webcam'];

@Component({
  selector: 'app-root',
  imports: [FormField],
  template: `
    <input [formField]="search.query" aria-label="Search" />
    <p>{{ visible().length }} results</p>
    <ul>
      @for (name of visible(); track name) {
        <li>{{ name }}</li>
      }
    </ul>
  `,
})
export class App {
  protected readonly model = signal({ query: '' });
  protected readonly search = form(this.model);
  protected readonly visible = computed(() =>
    products.filter((name) =>
      name.toLowerCase().includes(this.model().query.toLowerCase()),
    ),
  );
}
```

If you left Angular in the days of `NgModule` and `zone.js`, this probably looks unfamiliar. A new `ng new` project no longer installs `zone.js`, and components default to `OnPush`.

### Measured bundles

| Build | Gzipped JS |
| --- | --- |
| Vue 3.6.0-rc.20, Vapor only | 19.7 kB |
| Vue 3.5.48 | 25.5 kB |
| Angular 22.3.4, plain input | 35.9 kB |
| Angular 22.3.4, with Signal Forms | 58.3 kB |
| React 19.3.1 | 67.5 kB |

These use the default `create-vite` and `ng new` templates, with the router removed from Angular and the JS files compressed with `gzip -9`. This is the starting cost of a tiny app. A real one adds a router, a UI library and your own code, so don't use this table to predict how fast a large app will be.

## React: the widest ecosystem, and the most decisions

React's advantage is everything around it. When you need a date picker, an editor, a chart or a data grid, you usually have several good options to compare. In [State of JavaScript 2025](https://www.infoq.com/news/2026/03/state-of-js-survey-2025), 83.6% of respondents used React, although the survey also recorded plenty of complaints about it.

Why I still reach for it:

- **Server Components** through Next.js: components run on the server, read data directly and don't ship their code to the browser.
- **React Compiler 1.0** memoizes at build time and removes most `useMemo` and `useCallback` calls. I wrote [a separate post about it](/en/blog/react-compiler/).
- Version 19.3 made `<ViewTransition>` and Fragment refs stable. Details are in [my React 19.3 post](/en/blog/react-19-3/).
- A team that builds both web and mobile can carry its knowledge over to React Native.

The price is that freedom. Two React codebases can differ completely in routing, state, forms and data fetching. If a team doesn't agree on these early, cleaning up a few years later is hard.

## Vue: little ceremony, easy to read

Of the three snippets above, I find Vue's the easiest to read. The template is close to HTML and dependencies are tracked for you, with no dependency arrays to maintain. A new teammate can open one `.vue` file and see a component's logic, markup and styles.

It also works well in small doses. You can attach Vue to an existing server-rendered page and expand from there. When you need SSR and file-based routing, there is Nuxt.

The thing to wait for is **Vapor Mode** in Vue 3.6. Components compile straight to DOM operations and skip the Virtual DOM. You turn it on per component with one attribute:

```vue
<script setup vapor lang="ts">
```

In my measurement, the Vapor-only app was about 23% smaller than the Vue 3.5 one. It is still an RC, and it doesn't support the Options API or `v-memo` ([RC 1 release notes](https://newreleases.io/project/github/vuejs/core/release/v3.6.0-rc.1)). I would try it on a side project and keep production on 3.5.

Vue's weak spot is that it usually has fewer libraries and fewer candidates than React. Check the libraries you can't live without before you commit.

## Angular: decisions already made for the whole team

Angular is much leaner now than when I used it with Cordova. Signals remove most of the guesswork about when the UI updates, and `NgModule` boilerplate is no longer the default.

Its biggest advantage is still consistency. The router, forms, HTTP client, dependency injection and test tooling come as one set and move together with `ng update`. A developer switching between Angular projects finds a familiar structure.

Version 22 also changed the release schedule. Majors now arrive every 12 months instead of 6, and [each one is supported for 24 months](https://angular.dev/reference/releases). Angular 22 gets patches until June 2028. For banks, insurers or internal systems that run for years, that is a very practical reason to choose it.

In exchange, you learn more concepts before you become productive. For a landing page or a small MVP, Angular is usually more than you need.

## How AI does on each framework

Two benchmarks from Q4 2026 are worth reading, and they don't fully agree.

[Nolan Lawson](https://nolanlawson.com/2026/10/28/the-ai-cost-of-javascript-frameworks/) had Claude Opus 5.5 build a Pokémon app on 12 stacks, five times each. These are the medians for the relevant ones:

| Stack | Cost | Time | Lines of code |
| --- | --- | --- | --- |
| Nuxt (Vue) | $2.82 | 9.0 min | 1,415 |
| Next.js (React) | $3.14 | 10.9 min | 1,539 |
| React Router | $3.81 | 12.5 min | 1,564 |
| Angular | $4.97 | 17.2 min | 2,009 |

All four scored 98 or higher on Lighthouse performance. Two of the five Angular runs failed during measurement, so its line count comes from three apps.

[Angular.love](https://angular.love/angular-vs-react-in-ai-development-which-one-do-ai-agents-build-better) had Claude Sonnet 5 build a cinema booking app 30 times, split evenly between Angular and React:

- The median run met 69 of 69 criteria on both sides.
- Average cost was close: $4.19 for Angular, $4.37 for React.
- 6 of 15 React apps still had TypeScript errors. No Angular app did, because `ng build` always checks types.
- Two Angular apps hit an infinite loop, caused by an `effect()` that read and then wrote the same signal.

I checked the type-checking part. With a number passed where a string belongs, `ng build` fails, while `vite build` on its own stays green. The `create-vite` template catches the error because its script is `tsc -b && vite build`. The lesson is cheap: whatever the framework, make the agent run a type check before it says it is done.

Both benchmarks tested one small app and one model. I wouldn't choose a framework over a two-dollar difference per build.

### Docs for agents are now part of the framework

Agents often get new APIs wrong because their knowledge is older than the library. The framework teams are taking this seriously:

- Angular has an [MCP server inside the CLI](https://angular.dev/ai/mcp): `npx @angular/cli mcp`. Agents use it to search docs, read best practices and run builds and tests.
- Next.js has [a guide for AI agents](https://nextjs.org/docs/app/guides/ai-agents) and a [DevTools MCP](https://nextjs.org/docs/app/guides/mcp).
- Nuxt has an [MCP server](https://nuxt.com/docs/guide/ai/mcp) for docs, modules and changelogs.

Official tooling doesn't guarantee better output. Nolan Lawson himself suspects that current MCPs and skills may do more harm than good. Try with and without, then compare.

## Choosing a framework before and after AI

Comparing three frameworks properly used to take a lot of work. You read three sets of docs, built three todo apps, looked at star counts and found someone with experience to ask. Most teams didn't have that time, so they went with what they knew or with a blog post. Posts like this one included.

Now the most expensive part is nearly gone. An agent finished the builds and the bundle table above in a few minutes.

| Task | Before | With AI |
| --- | --- | --- |
| Learning the syntax | Read each set of docs | Ask in terms you already know, then confirm in the docs |
| Prototyping | A todo app, often in one framework only | The same real screen in all three |
| Comparing performance | Rely on other people's benchmarks | Build and measure with your own requirements |
| Uneven experience in the team | Weeks of ramp-up | An agent explains and suggests, people still review |
| Changing your mind later | A very expensive rewrite | Cheaper to type, still expensive in testing, data and risk |

The last row is where it is easy to be too optimistic. AI can translate a component from Vue to React quickly, but someone still has to confirm that every business flow works.

### A prompt for your own comparison

Pick a difficult screen from your own product. A todo app won't expose any problems.

```text
Build the screen described in SPEC.md in React, Vue and Angular,
each in its own directory.

- Check npm for the latest stable versions before installing. No RCs.
- Read the official docs for those exact versions. Don't rely on memory.
- All three share the Playwright tests in /tests. Don't edit the tests.
- Type check, tests and production build must pass.
- Report: gzipped JS, lines of code, extra libraries you needed,
  and the places you had to fix more than once.
```

Then read all three diffs. If you can't follow a piece of code on day one, you won't follow it during a 2 a.m. incident either.

:::advanced
### Keeping the comparison fair

Agent results vary between runs. One run per framework gives you a feeling, which is still short of a conclusion. If the decision is expensive, run each one at least five times, take the median and record the failures too.

Keep these fixed: the model, the reasoning level, the spec, the design tokens, and a fresh session for every run. Tests should target roles and labels instead of CSS classes so that all three versions can share them. You can also hide the tests until the agent is done, as Angular.love did, so it can't write code just to satisfy them.

A second round is worth adding: give the agent a change request against the code it just wrote. Most of an app's life is spent changing old code, and both benchmarks above only measured building from scratch.
:::

## What AI can't decide for you yet

- What your team is good at, and who is on call when production breaks.
- The hiring market where you are.
- Required libraries, such as a company design system that only exists for React.
- Whether this app lives for six months or six years.

An agent can list trade-offs very well, but it doesn't know that two of your Angular developers just left.

## So what would I pick?

| Situation | I lean towards |
| --- | --- |
| A product that needs SEO, lots of data and fast hiring | React with Next.js |
| One team for web and mobile | React with React Native |
| A small team that wants to ship fast with readable code | Vue with Nuxt |
| Adding interactivity to an existing server-rendered page | Vue |
| A large internal system with many teams and a long life | Angular |
| A blog or content site | Astro, like [this one](/en/blog/why-i-chose-astro/) |

If your team is already doing fine with one of the three, I would stay. All of them are well maintained and they keep learning from each other. Using AI to upgrade the codebase you have usually pays off better than using it to rewrite from scratch.

Sources: [React 19.3](https://react.dev/blog/2026/09/09/react-19-3), [Vue 3.6 changelog](https://github.com/vuejs/core/blob/minor/CHANGELOG.md), [Angular changelog](https://github.com/angular/angular/blob/main/CHANGELOG.md), [Angular 22 overview](https://angular.love/angular-22-key-features-and-changes), [Angular release schedule](https://angular.dev/reference/releases), and the two benchmarks linked above.
