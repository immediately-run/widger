---
id: WID-5
title: WID-5 — Check links, path fields and unlisted pages
status: done
depends_on: [WID-3]
order: 50
tags: [check]
assignee: Claude
updated: 2026-12-29
---

**Depends on:** WID-3.

### Why

Broken links are the most common fault, and OKForest alone skips `.mdx` pages and reports links inside MDX comments.

### What to build

Widger's own link reading for `.md` and `.mdx`, and the rules `link-broken`, `link-section` and `page-unlisted` (R-WID-10, R-WID-12). Links in code are ignored. Heading IDs come from `@immediately-run/mdx-plugins`.

### Exit criteria

- [x] `npm test`: each new rule has an example that passes and one that it reports
- [x] `npm test`: covers inline, reference and image links, path fields, links from the root, encoded paths and links that leave the knowledge base

## Status

_filed 2026-12-29._

_2026-12-29: claimed by Claude._

_2026-12-29: done._
