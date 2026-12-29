---
id: WID-20
title: WID-20 — Release Widger 1.0
status: done
depends_on: [WID-11, WID-14, WID-15, WID-16, WID-17, WID-18, WID-19]
order: 200
tags: [release]
assignee: Claude
updated: 2026-12-29
---

**Depends on:** WID-11, WID-14, WID-15, WID-16, WID-17, WID-18, WID-19.

### Why

1.0 is finished when every point of the definition of done holds.

### What to build

Take the definition of done out of `spec/TOOL_SPEC.md`, start `SPEC_HISTORY.md`, tag `spec-v1.0` and publish. **This waits on the owner,** who makes the release.

### Exit criteria

- [x] each of the 11 points is linked to its evidence in this ticket's Status
- [x] `npm view @immediately-run/widger version` prints 1.0.0
- [x] `git tag` lists `spec-v1.0`

## Status

_filed 2026-12-29._

_2026-12-29: claimed by Claude._

_2026-12-29: prepared version 1.0.0 and the format's history. The definition of done, which the owner accepted on 2026-12-29, left
[the tool's page](../spec/TOOL_SPEC.md). Its 11 points, with their evidence:_

1. **Real use:** `check` runs in CI on the five knowledge bases, with settings only: Baton ([#1123](https://github.com/immediately-run/baton/pull/1123)),
   Gemini Wiki ([#4](https://github.com/neumark/gemini-wiki/pull/4)), Vitrina ([#8](https://github.com/neumark/vitrina/pull/8)) and the
   two in a private repository ([WID-17](WID-17.md)).
2. **OKF:** Google's sample bundles in [`test/google-bundles`](../test/google-bundles) give no errors.
3. **Moves:** [`test/live/moves.ts`](../test/live/moves.ts) moved every page there and back: Baton 21, the private repository 69,
   Vitrina 3. Gemini Wiki has no articles, so a copy with 2 sample articles stood in.
4. **IDs:** "an ID finds its page after a move, a rename and a change to .mdx" in [`move.test.ts`](../test/move.test.ts), and
   "--against fails a branch that drops an ID, and one that copies an ID" in [`cli.test.ts`](../test/cli.test.ts).
5. **Moves without the tool:** "--fix repairs every PageLink after a move without the tool" in [`mdx.test.ts`](../test/mdx.test.ts).
6. **Small edits:** [`fields.test.ts`](../test/fields.test.ts) compares the changed lines.
7. **No tool:** [`test/live/agent.ts`](../test/live/agent.ts) passed four times ([WID-19](WID-19.md)).
8. **In the browser:** [`test/live/check-app.ts`](../test/live/check-app.ts) passes with `1.0.0-rc.3` from npm ([WID-18](WID-18.md)).
9. **Grove:** [`test/live/grove.ts`](../test/live/grove.ts) passes at `d6d9dcb`.
10. **Something is deleted:** Gemini Wiki's Python checker, in its [#4](https://github.com/neumark/gemini-wiki/pull/4).
11. **Every check is tested:** "every rule has an example that passes and one that it reports" in [`rules.test.ts`](../test/rules.test.ts).

_Left for the owner: publish the GitHub Release `v1.0.0`. Then tag `spec-v1.0` as [docs/releasing.md](../docs/releasing.md) says, and
let `examples/check-app` use 1.0.0._

_2026-12-29: `1.0.0` is on npm under `latest`, published by the workflow. Left: the tag `spec-v1.0`, which the owner pushes, and the
trial of `examples/check-app` with 1.0.0, once esm.sh has it._

_2026-12-29: the owner pushed `spec-v1.0`, on the same commit as `v1.0.0`. `examples/check-app` passes on immediately.run with 1.0.0 from
npm, through esm.sh._

_2026-12-29: done._
