---
id: WID-11
title: WID-11 — Add init --grove
status: in-progress
depends_on: [WID-10]
order: 110
tags: [grove]
assignee: Claude
---

**Depends on:** WID-10.

### Why

A knowledge base should be able to start using Grove later, with no page rewritten.

### What to build

`widger init --grove` writes the viewer marker and a home page, and nothing else (R-WID-21).

### Exit criteria

- [ ] `npm test`: no existing file changes
- [ ] a browser test: a knowledge base of `.md` pages opens in Grove on immediately.run, and its home page and one linked page show their text

## Status

_filed 2026-12-29._

_2026-12-29: claimed by Claude._
