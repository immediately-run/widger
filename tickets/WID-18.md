---
id: WID-18
title: WID-18 — Check and move pages in an immediately.run app
status: done
depends_on: [WID-12, WID-13]
order: 180
tags: [browser]
assignee: Claude
updated: 2026-12-29
---

**Depends on:** WID-12, WID-13.

### Why

Point 8 of the definition of done: apps get the same tools as the command line.

### What to build

The trial app from WID-12, using the published package, also moves a page and writes the result.

### Exit criteria

- [x] a browser test on immediately.run: after the app moves a page, `widger check` on the written files gives no new findings

## Status

_filed 2026-12-29._

_2026-12-29: claimed by Claude._

_2026-12-29: the app moves a page and writes the files. With this checkout's build, `node test/live/check-app.ts build`
passes on immediately.run: the files are the same as after `widger move`, and `check` finds nothing new. With the package
from npm the app doesn't start: immediately.run's package service rewrites private names (`#name`) with functions that the
app doesn't have (`swcHelpers.classPrivateFieldLooseKey is not a function`). The build now writes them in an older form.
Left: publish `1.0.0-rc.3`, and run `node test/live/check-app.ts`._

_2026-12-29: with `1.0.0-rc.3` from npm, `node test/live/check-app.ts` passes: the same 19 findings as the command, and after a
move the same 33 files, with nothing new from `check`. immediately.run loaded it through esm.sh, because its own package
service can take days to get a new version. That service is where the older releases failed, and it hasn't been tried with
this one._

_2026-12-29: done._

_2026-12-29: it also passes with Widger as a Git dependency, at a commit that contained the built files. `main` has none, so
`github:immediately-run/widger#main` does not work._
