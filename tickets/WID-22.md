---
id: WID-22
title: WID-22 — Make a website on GitHub Pages
status: done
depends_on: []
assignee: Claude
updated: 2026-12-29
---

**Depends on:** none.

### Why

People and coding agents need one address that says what Widger is and how to set it up. Dibber has such a site.

### What to build

One self-contained page in the style of Dibber's site, published at https://immediately-run.github.io/widger/ by the organization's shared Pages workflow, with favicons, a preview image, `llms.txt` and an install guide for agents.

### Exit criteria

- [x] a test: `site/index.html` is the build of `site/src/`, loads nothing from other sites, and names only files that are published beside it
- [x] a test: the page and `docs/install.md` give agents the same commands, and the page's example passes `check`
- [x] after the merge, `curl -sf https://immediately-run.github.io/widger/` returns the page

## Status

_filed 2026-12-29._

_2026-12-29: claimed by Claude._

_2026-12-29: the owner asked for the site. Built: the page, `docs/install.md`, `llms.txt` and the workflow, which is the same file as
Dibber's, written by `zip-cache-stub.mjs` in new-project-template. Visits are not counted, because the site has no Plausible script ID yet.
Left: the merge, and then the last criterion._

_2026-12-29: merged. The site is live, and its page is the one in the repository._

_2026-12-29: done._
