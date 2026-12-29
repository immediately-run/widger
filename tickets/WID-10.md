---
id: WID-10
title: WID-10 — Add the init command and the agent skills
status: available
depends_on: [WID-7, WID-8, WID-9]
order: 100
tags: [commands]
---

**Depends on:** WID-7, WID-8, WID-9.

### Why

A repository should be ready to use after one command, and still work for an agent without the tool.

### What to build

`widger init` with its `AGENTS.md` section, and the three skills: find an answer, write a page, reorganize (R-WID-21, R-WID-24).

### Exit criteria

- [ ] `npm test`: `init` changes no existing page, and running it twice changes nothing
- [ ] `npm test`: `check` gives no errors straight after `init`

## Status

_filed 2026-12-29._
