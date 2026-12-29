---
id: WID-13
title: WID-13 — Publish a 1.0 release candidate to npm
status: done
depends_on: [WID-8, WID-9, WID-10]
order: 130
tags: [release]
updated: 2026-12-29
---

**Depends on:** WID-8, WID-9, WID-10.

### Why

Other repositories need a pinned version to use in CI.

### What to build

The package `@immediately-run/widger`, published from a GitHub Release in the way Dibber is. **This waits on the owner:** the npm trusted publisher, the workflow file and the release itself are the owner's to set up or approve.

### Exit criteria

- [x] `npx -y @immediately-run/widger@next --help` prints the usage in an empty folder

## Status

_filed 2026-12-29._

_2026-12-29: prepared. The package builds to files that need no other package, `test/package.test.ts` installs the
packed file in an empty folder and uses its command, library and types, and there is a README._

_2026-12-29: with the owner's approval, `ci.yml` got the job that publishes. The version is `1.0.0-rc.1`. Left for the
owner: the steps under "Once, by the owner" in [docs/releasing.md](../docs/releasing.md)._

_2026-12-29: the owner made the package on npm, with a placeholder `0.0.0-stage`, and set up trusted publishing._

_2026-12-29: the owner published `1.0.0-rc.1` by hand, under the npm tag `prerelease`. The workflow's run for the GitHub
Release `v1.0.0-rc.1` then failed, because npm doesn't accept a version twice. So `next` doesn't exist yet: it comes with
`1.0.0-rc.2`, which the workflow publishes from a GitHub Release._

_2026-12-29: `1.0.0-rc.2` came from the workflow, with trusted publishing, and is on npm under `next`. In an empty folder,
`npx -y @immediately-run/widger@next --help` prints the usage._

_2026-12-29: done._
