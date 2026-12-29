---
id: WID-19
title: WID-19 — Test that an agent can work without the tool
status: available
depends_on: [WID-10]
order: 190
tags: [adoption]
---

**Depends on:** WID-10.

### Why

A knowledge base must be useful with only Git and a text editor.

### What to build

A repeatable trial: an agent in a repository after `init`, with no `widger` command and no skills, finds an answer, adds a page and marks one as replaced.

### Exit criteria

- [ ] a script runs the three tasks and compares each result with the expected page or answer
- [ ] `widger check` gives no errors on what the agent wrote

## Status

_filed 2026-12-29._
