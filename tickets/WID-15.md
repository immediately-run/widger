---
id: WID-15
title: WID-15 — Use Widger in Gemini Wiki, and delete its Python link checker
status: done
depends_on: [WID-13]
order: 150
tags: [adoption]
assignee: Claude
updated: 2026-12-29
---

**Depends on:** WID-13.

### Why

The Python checker is the kind of one-off tool that Widger replaces.

### What to build

In the `gemini-wiki` repository, by pull request: a root `index.md` with `okf_version`, settings, and `check` in CI in place of `tools/wiki_links.py`. **The CI change needs the owner's approval.**

### Exit criteria

- [x] CI in `gemini-wiki` runs `widger check` with no errors, on settings only
- [x] `git ls-files tools/wiki_links.py` prints nothing, and nothing in the repository refers to it
- [x] the move test from WID-8 passes on every page

## Status

_filed 2026-12-29._

_2026-12-29: claimed by Claude._

_2026-12-29: [gemini-wiki #4](https://github.com/neumark/gemini-wiki/pull/4) has the settings, `wiki/index.md` and a new workflow,
which the owner approved, and deletes the Python checker. The repository is a template without articles, so the move test
ran on a copy with the example from its skill and a second article. Left: the owner's merge._

_2026-12-29: merged. The workflow passes on `main`._

_2026-12-29: done._
