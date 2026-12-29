---
id: WID-10
title: WID-10 — Add the init command and the agent skills
status: done
depends_on: [WID-7, WID-8, WID-9]
order: 100
tags: [commands]
assignee: Claude
updated: 2026-12-29
---

**Depends on:** WID-7, WID-8, WID-9.

### Why

A repository should be ready to use after one command, and still work for an agent without the tool.

### What to build

`widger init` with its `AGENTS.md` section, and the three skills: find an answer, write a page, reorganize (R-WID-21, R-WID-24).

### Exit criteria

- [x] `npm test`: `init` changes no existing page, and running it twice changes nothing
- [x] `npm test`: `check` gives no errors straight after `init`

## Status

_filed 2026-12-29._

_2026-12-29: claimed by Claude._

_2026-12-29: done._
