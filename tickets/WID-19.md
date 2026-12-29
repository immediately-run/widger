---
id: WID-19
title: WID-19 — Test that an agent can work without the tool
status: done
depends_on: [WID-10]
order: 190
tags: [adoption]
assignee: Claude
updated: 2026-12-29
---

**Depends on:** WID-10.

### Why

A knowledge base must be useful with only Git and a text editor.

### What to build

A repeatable trial: an agent in a repository after `init`, with no `widger` command and no skills, finds an answer, adds a page and marks one as replaced.

### Exit criteria

- [x] a script runs the three tasks and compares each result with the expected page or answer
- [x] `widger check` gives no errors on what the agent wrote

## Status

_filed 2026-12-29._

_2026-12-29: claimed by Claude._

_2026-12-29: `test/live/agent.ts`, run by hand with `npm run test:live`, gives Claude Code the three tasks in fresh
copies of the example, with file tools and `git` only. It passed three times with a small model and once with a
larger one. At first both models marked the old page as deprecated but left out `superseded_by`, because the
section in `AGENTS.md` didn't mention it. The section now says how to replace a page. Without the section, two of
the three tasks fail, so the trial does test it._

_2026-12-29: done._
