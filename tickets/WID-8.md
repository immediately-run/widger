---
id: WID-8
title: WID-8 — Add the move command
status: available
depends_on: [WID-6]
order: 80
tags: [commands]
---

**Depends on:** WID-6.

### Why

Moving pages without breaking links is the main reason to use the tool.

### What to build

`widger move` for pages and folders, as R-WID-23 says: every link in the repository, a change to `.mdx`, a move to another knowledge base, and `--stub`.

### Exit criteria

- [ ] `npm test`: moving every page of a sample knowledge base to another folder and back gives no new findings, and every link leads to the same page
- [ ] `npm test`: an ID finds its page after a move, a rename and a change to `.mdx`
- [ ] `npm test`: a move that can't be completed writes nothing
- [ ] `npm test`: links from files outside the knowledge base are corrected

## Status

_filed 2026-12-29._
