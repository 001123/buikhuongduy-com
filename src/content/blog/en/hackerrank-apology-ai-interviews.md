---
title: "HackerRank's Apology, a New Chapter for Technical Interviews"
seoTitle: "HackerRank's Apology, a New Chapter for Tech Interviews"
description: "HackerRank's CEO wrote an apology for helping turn technical interviews into months of algorithm grinding, and announced scoring based on real repo tasks with an AI interviewer called Chakra. Here is my view, as a candidate who is interviewing right now, on the role of AI in building software."
pubDate: 2026-12-03T13:30:00+07:00
category: ai
tags: [ai, career, interview, agents]
---

:::tldr
- Vivek, HackerRank's CEO, wrote **"Sorry, we made you grind leetcode"**: an admission that HackerRank helped turn technical interviews into months of grinding problems with little link to the actual job.
- They are changing three things: problems become **real tasks in a repo**, scoring moves to **AI fluency and judgment**, and the coding environment becomes an **IDE with agents**. All of it ships as **Chakra**, an AI interviewer.
- Chakra asks follow-ups: *why that approach, what would you change, how did you validate the AI-generated code*. I think every candidate should answer these for themselves before any interview.
- I agree with the direction, but I'm not dropping algorithm practice yet: the letter gives no new weighting, and most companies I talk to still interview the old way.
:::

I've spent the last few weeks preparing for interviews, including all three of HackerRank's SQL certifications: [Basic](https://www.hackerrank.com/certificates/a5f9606eb957), [Intermediate](https://www.hackerrank.com/certificates/53b4465723da) and [Advanced](https://www.hackerrank.com/certificates/859d96040442) (I wrote up how I prepared in [my SQL certification post](/en/blog/hackerrank-sql-certification/)). A few days after passing them, I read [a letter from HackerRank's CEO](https://www.hackerrank.com/writing/why-were-sorry) that opens with: "We're sorry we made you grind leetcode."

The timing made me laugh. After reading it all, though, I noticed it hits a question I answered poorly in a recent interview: **what role does AI play in building software, and what is left for the human?**

This post covers what the letter says, then what I think about it as someone looking for a job.

## What the letter says

It's short, signed by Vivek, co-founder and CEO of HackerRank. The apology line is also on billboards around San Francisco.

The core point: HackerRank didn't invent algorithmic interviews, but they "helped normalize" them, to the point where getting hired meant months of grinding. Technical interviews went through brain teasers, reading code over the phone, whiteboard coding, then LeetCode-style problems. Each step got a bit closer to real work. In their own words, though, they were still mostly measuring how well someone **prepared for an interview**, and much less how well they could **build software**.

The reason to change now is AI. Developers plan with agents, build with them, and review what they produce. The key skill is knowing when code is good, when it needs another pass, and when it's wrong.

Three changes were announced:

| | Before | After |
| --- | --- | --- |
| Problems | Algorithmic questions | Real work in code repositories |
| Scoring | Code correctness | AI fluency and judgment |
| Environment | IDE | Agentic development environment |

All of this is packaged as **Chakra**, which they call an "agentic interviewer". Candidates get a realistic problem and can use AI tools the way they would at work. Afterward Chakra asks: "Why did you choose that approach? What would you change? How did you validate the AI-generated code?" Hiring teams then see **how** someone solved the problem, beyond the final output.

On algorithms, the letter says they still have value and the issue is how much weight they carry. It doesn't say what the new weight is.

## Where I agree

My daily work rarely looks like "invent an algorithm, then type it out". The site you're reading is the closest example: agents write most of the code. I write the requirements, keep the context in `AGENTS.md`, read the diff, run the build, and check Lighthouse before merging. I built [KD Code](/en/blog/why-i-built-kd-code/) because I wanted to coordinate several agents at once.

What decides quality in that loop is the number of times I say "not yet, do it again". An agent added a fade-in effect to the home page cards. It looked smooth, but while a card was half transparent, the accessibility checker flagged a contrast error. An agent added one more font weight to make headings look nicer, and the home page performance score dropped from 100 to 98. No LeetCode problem measures that.

So when HackerRank says **judgment** is what should be scored, I think they're right.

## Answering Chakra's three questions myself

I took Chakra's questions as an exercise and applied them to real work I'm doing: adding a sticky comment with the Cloudflare preview link to every PR in this repo.

**Why that approach?** The deploy workflow already produces the preview URL. I only needed one more step to post it on the PR using the built-in `GITHUB_TOKEN`. No new secrets, no external service. The comment is updated in place instead of spamming a new one on each push.

**What would you change?** If I did it again, I'd move the "find the old comment" logic into its own action so other repos could reuse it. I kept it inline to ship faster.

**How did you validate the AI-generated code?** Open a test PR, push twice, check that the comment is updated rather than duplicated. Read the workflow's `permissions` block carefully, because that's where agents tend to grant more than needed.

Writing these out, I noticed the third question is the hardest and the one I usually answer vaguely ("I reviewed it"). Interviewers want to hear **what exactly you checked**.

## What AI does, what I do

This is the part I fumbled in an interview, so here it is written down. It's how I actually work, phase by phase:

| Phase | AI does | I do |
| --- | --- | --- |
| Clarify requirements | Asks questions, lists edge cases | Fix the scope, decide what not to build |
| Design | Proposes options with trade-offs | Pick one and own that choice |
| Write code | Most of the code and tests | Prepare context and conventions, split the work |
| Review | Scans for common mistakes, suggests fixes | Read the diff, especially permissions, data and security |
| Test | Writes and runs tests, takes screenshots | Try it on real devices, decide when it's good enough |
| Release | Runs CI, drafts the PR description | Press merge, watch it after it hits production |

The 30-second version: **AI does most of the hands-on work and offers options. The human sets the requirements, picks the direction, validates the result, and answers for it when something breaks.** I wrote more about that last part in [What AI Cannot Do Yet](/en/blog/what-ai-cannot-do-yet/).

## Where I still have doubts

I like the direction, but the letter leaves some questions open.

It doesn't say how Chakra scores "AI fluency". Take one candidate who hands everything to the agent and explains it smoothly, and another who writes more by hand but explains it clumsily. Who scores higher? Without a public rubric, candidates will guess, and guessing at the test is how a new kind of grind starts.

An AI interviewing a human will also take time to trust. A human interviewer can step in when they see you misread the problem. How well Chakra does that, we'll only know by trying it.

And for candidates in Vietnam like me, most technical rounds I see still include an algorithm question or an online test. One company changing its approach doesn't move the whole market overnight. I'm keeping DSA practice on my schedule, just with less time than before.

:::advanced
### Preparing for a "real work in a repo" interview

If you get a Chakra-style interview, or a take-home that allows AI, these are the habits I'm practicing:

- **Read the repo before writing a prompt.** Spend a few minutes on the folder structure, the scripts in `package.json`, and how tests run. The agent does much better when you give it the right files, and the interviewer sees that you know where you are.
- **Small steps, small commits.** One clear goal per step, run the tests, then move on. The commit history is evidence of how you think.
- **State what "done" means.** Before handing work to the agent, say which tests must pass and which edge cases must be handled. That's the judgment the interviewer wants to see.
- **Read the diff like a teammate's PR.** Look for the usual agent mistakes: errors caught and swallowed, permissions wider than needed, edits to unrelated files, tests that only assert against their own mocks.
- **Keep one rejection on record.** When the agent suggests something you don't use, note why. When asked "what would you change", you'll have a real answer.

My current drill: take a real issue from a personal repo, set a 45-minute limit, think out loud while working, then answer Chakra's three questions.
:::

## Wrapping up

I don't think LeetCode is going away tomorrow. But when the company that helped make it the standard publicly apologizes for it, the direction is fairly clear: technical rounds will look more and more like a real working session with AI beside you, and interviewers will care more about how you **decide and validate** than how fast you type.

For me, the thing to practice starting today is explaining clearly how I checked the code AI wrote. I answered that poorly once. Now I have this post to study from.
