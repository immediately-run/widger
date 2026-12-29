---
id: WID-15
title: WID-15 — Use Widger in Gemini Wiki, and delete its Python link checker
status: available
depends_on: [WID-13]
order: 150
tags: [adoption]
---

**Depends on:** WID-13.

### Why

The Python checker is the kind of one-off tool that Widger replaces.

### What to build

In the `gemini-wiki` repository, by pull request: a root `index.md` with `okf_version`, settings, and `check` in CI in place of `tools/wiki_links.py`. **The CI change needs the owner's approval.**

### Exit criteria

- [ ] CI in `gemini-wiki` runs `widger check` with no errors, on settings only
- [ ] `git ls-files tools/wiki_links.py` prints nothing, and nothing in the repository refers to it
- [ ] the move test from WID-8 passes on every page

## Status

_filed 2026-12-29._
