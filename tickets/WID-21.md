---
id: WID-21
title: WID-21 — Publish the format as its own spec, apart from the tool's
status: done
depends_on: []
assignee: Claude
updated: 2026-12-29
---

**Depends on:** none.

### Why

A knowledge base here is OKF 0.3 with a few additions, such as the page ID. Somebody who writes or reads one with another tool needs those additions, and nothing about the `widger` command. One page held both.

### What to build

`SPEC.md` describes the files alone: what is added to OKF 0.3, what OKF says about each addition and what other OKF tools make of it. It credits OKF. What the command and the library do moves to `spec/TOOL_SPEC.md`. Rules keep their numbers.

### Exit criteria

- [x] `npm test`: every rule is defined in one of the two pages, and every rule that the code cites is in the page it names
- [x] `npm test`: every link in the two pages and the README leads to a file and a section that exist

## Status

_filed 2026-12-29._

_2026-12-29: claimed by Claude._

_2026-12-29: done._
