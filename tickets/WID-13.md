---
id: WID-13
title: WID-13 — Publish a 1.0 release candidate to npm
status: available
depends_on: [WID-8, WID-9, WID-10]
order: 130
tags: [release]
---

**Depends on:** WID-8, WID-9, WID-10.

### Why

Other repositories need a pinned version to use in CI.

### What to build

The package `@immediately-run/widger`, published from a GitHub Release in the way Dibber is. **This waits on the owner:** the npm trusted publisher, the workflow file and the release itself are the owner's to set up or approve.

### Exit criteria

- [ ] `npx -y @immediately-run/widger@next --help` prints the usage in an empty folder

## Status

_filed 2026-12-29._

_2026-12-29: prepared. The package builds to files that need no other package, `test/package.test.ts` installs the
packed file in an empty folder and uses its command, library and types, and there is a README. Left for the owner:
the npm package and its trusted publisher, and the workflow that publishes. With them, `private` comes out of
`package.json`, the version becomes `1.0.0-rc.1`, `prepack` runs the build, and the README drops its note about npm._
