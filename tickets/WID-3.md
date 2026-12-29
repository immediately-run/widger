---
id: WID-3
title: WID-3 — Add the check command, with the OKF and type rules
status: done
depends_on: [WID-2]
order: 30
tags: [check]
assignee: Claude
updated: 2026-12-29
---

**Depends on:** WID-2.

### Why

The other rules plug into this one, and it is the first part that is useful alone.

### What to build

`widger check` with severities, `--json`, `--strict` and exit codes (R-WID-17, R-WID-20), and the rules `frontmatter-invalid`, `okf-version`, `type-missing`, `type-schema` (R-WID-14) and `path-case`. A set of examples holds one that passes and one that fails for each rule, as point 11 of the definition of done asks.

### Exit criteria

- [x] `npm test` fails when a rule has no passing example or no failing one
- [x] `npm test`: each new rule has an example that passes and one that it reports
- [x] `npm test`: Google's sample bundles, at a pinned commit, give no errors
- [x] `npm test`: exit codes are 0, 1 and 2 as R-WID-20 says

## Status

_filed 2026-12-29._

_2026-12-29: claimed by Claude._

_2026-12-29: done._
