---
id: WID-11
title: WID-11 — Add init --grove
status: done
depends_on: [WID-10]
order: 110
tags: [grove]
assignee: Claude
updated: 2026-12-29
---

**Depends on:** WID-10.

### Why

A knowledge base should be able to start using Grove later, with no page rewritten.

### What to build

`widger init --grove` writes the viewer marker and a home page, and nothing else (R-WID-21).

### Exit criteria

- [x] `npm test`: no existing file changes
- [x] a browser test: a knowledge base of `.md` pages opens in Grove on immediately.run, and its home page and one linked page show their text

## Status

_filed 2026-12-29._

_2026-12-29: claimed by Claude._

_2026-12-29: `test/live/grove.ts` opened the pages of a pushed commit on immediately.run: the home page, the
contents and two linked `.md` pages showed their text. It is run by hand with `npm run test:live`, because it
needs a browser, the network and a pushed commit._

_2026-12-29: done._
