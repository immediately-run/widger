---
id: WID-12
title: WID-12 — Run check in an immediately.run app, as an early trial
status: done
depends_on: [WID-3]
order: 120
tags: [browser]
assignee: Claude
updated: 2026-12-29
---

**Depends on:** WID-3.

### Why

Working in browser apps is a main reason for choosing TypeScript. So far only OKForest was tried, in a sandboxed frame and not on immediately.run. A problem here is cheaper to find now than at 1.0.

### What to build

A small app that loads this library from a pinned commit and shows the findings for a knowledge base. Record what had to change under Status.

### Exit criteria

- [x] a browser test on immediately.run: the app lists the same findings as `widger check --json` for the same files

## Status

_filed 2026-12-29._

_2026-12-29: claimed by Claude._

_2026-12-29: works. `test/live/check-app.ts`, run by hand with `npm run test:live`, lists the same 19 findings
in the app and on the command line. What had to change:_

- _The package now contains the code of everything it uses (`scripts/build.ts`), and has no dependencies. With
  them, the app didn't start, for three reasons. immediately.run's package service didn't have the newest
  versions of 19 packages. Its fallback, esm.sh, refuses a request that names more than 64 packages, and this app
  had more. And it picks the development build of the Markdown parser, which needs Node's `events` and a file that
  the package service leaves out._
- _A `github:` dependency on a commit can't work, because a commit holds no build. Until Widger is on npm, the
  test builds the library from the commit and puts it beside the app's source. Loading it from npm is tested in
  [WID-18](WID-18.md)._

_2026-12-29: done._
