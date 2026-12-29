---
id: WID-6
title: WID-6 — Check MDX pages, components and PageLink
status: done
depends_on: [WID-4, WID-5]
order: 60
tags: [check]
assignee: Claude
updated: 2026-12-29
---

**Depends on:** WID-4, WID-5.

### Why

MDX pages must read the same in both of Grove's modes, and a `PageLink` must lead to a page that exists.

### What to build

The rules `mdx-invalid`, `mdx-not-ready`, `component-unknown`, `component-props`, `library-undescribed`, `pagelink-invalid` and `pagelink-stale`, and the part of `check --fix` that corrects `PageLink` paths (R-WID-11, R-WID-13, R-WID-15, R-WID-19).

### Exit criteria

- [x] `npm test`: each new rule has an example that passes and one that it reports
- [x] `npm test`: after a plain `git mv`, `check --fix` repairs every `PageLink` to the page and keeps each section
- [x] `npm test`: changing a library's pin in `immediately.run.json` fails `check` until the description file for the new commit is there, and the finding prints the download command
- [x] `npm test`: Grove's own `viewer.manifest.json` is accepted as a component description file

## Status

_filed 2026-12-29._

_2026-12-29: `library-undescribed` added, after the owner decided how copies of description files are kept up to date (R-WID-15)._

_2026-12-29: claimed by Claude._

_2026-12-29: done._
