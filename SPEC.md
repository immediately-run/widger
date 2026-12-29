# The Widger format — knowledge bases in Git, on top of OKF

**Version:** 1.0 ([history](SPEC_HISTORY.md)) · **Extends:** [Open Knowledge Format 0.3](https://github.com/open-knowledge-format/open-knowledge-format/blob/main/SPEC.md) · **Updated:** 2026-12-29

This page describes how to keep knowledge bases as files in a Git repository. The format is the **Open
Knowledge Format (OKF) 0.3**, with a few additions. OKF defines the pages, their frontmatter, the links and
the index files. This page only says what is added, so read [OKF's specification](https://github.com/open-knowledge-format/open-knowledge-format/blob/main/SPEC.md)
first. Where this page says nothing, OKF decides.

Anyone can use the format, by hand or with a tool of their own. The `widger` command is one tool that reads
and writes it, and has [a specification of its own](spec/TOOL_SPEC.md).

**How to read this page.** The rules are numbered `R-WID-n`. A number is never reused, and the two
specifications share one series. "OKF §4.1" means that section of OKF 0.3. Where OKF says *bundle* and
*concept*, this page says *knowledge base* and *page*.

## What it adds to OKF

| Addition | What OKF 0.3 says about it | What other OKF tools see |
|---|---|---|
| [A page ID](#2-page-ids) in the frontmatter, `x-widger-id` | Producers may add keys, best named `x-<producer>-<name>` (§4.1) | a key that they don't know, and keep |
| [Settings](#1-the-knowledge-base) in `.widger/` at the repository root | names that start with `.` aren't part of a bundle (§3.2) | nothing |
| [Several knowledge bases](#1-the-knowledge-base) in a repository, also one inside another | a bundle can be a folder in a larger repository (§3) | separate bundles; an inner one also looks like part of the outer one |
| [More path fields](#3-links), named in the settings | nothing | keys that they don't know |
| [Schemas for page types](#5-types-and-components) | any `type` is allowed, and there is no registry of types | nothing |
| [Pages in MDX](#4-mdx), with components | files that don't end in `.md` are assets (§3.2) | an asset, not a page |
| [`PageLink`](#3-links), a link that also carries an ID | only in `.mdx` pages, so nothing | nothing |

So a knowledge base in this format is also an OKF bundle, and every OKF tool can read its `.md` pages. To keep
all pages readable for them, use only `.md`.

## The files

```
.widger/                          # Optional: settings, for the whole repository.
  config.json
  libraries/<name>@<commit>.json  # Descriptions of component libraries.
docs/knowledge/                   # A knowledge base. It can have any name and place.
  index.md                        # Has `okf_version: "0.3"`, and links to the pages.
  lessons/
    move-with-soil.md             # A page.
    sow-in-rows.mdx               # A page that uses components.
```

A page:

```markdown
---
type: Lesson
title: Move seedlings with their soil
description: Why the roots stay covered.
x-widger-id: b8s3q9ct70
---

# Move seedlings with their soil

Lift a seedling with the soil around it. [A widger](../widger.md) is made for that.
```

Of these fields, OKF requires `type`, and `x-widger-id` is the only one that OKF doesn't define.
[`examples/gardening`](examples/gardening/index.md) is a small knowledge base to look at.

## Without a tool

A knowledge base is useful with only Git and a text editor:

- **Find an answer:** start at the knowledge base's `index.md` and follow links, or use `grep`.
- **Find a page by ID:** `grep -rn "k7m2p9xq4t" .`
- **Add a page:** write a `.md` file with a `type`, and link to it from `index.md`. The ID can be added later.
- **Replace a page:** write the new page, and set `status: deprecated` and `superseded_by` in the old one's
  frontmatter.
- **Move a page:** move the file, then correct the links to it.

## 1. The knowledge base

- **R-WID-1 (a folder in OKF 0.3).** A knowledge base is one folder that is a conformant OKF 0.3 bundle
  (OKF §11.1).
- **R-WID-2 (pages).** A page is a `.md` or `.mdx` file whose frontmatter has a non-empty `type`.
  - `index` and `log` are reserved names in both extensions, and are never pages.
  - `.md` is the default. `.mdx` is for pages that use components.
- **R-WID-3 (several per repository).** A repository may hold any number of knowledge bases.
  Without settings, a folder is one when its `index.md` has `okf_version` in its frontmatter.
  With `bases` in the settings, exactly the listed folders are. A knowledge base inside another
  is separate: its files belong to the inner one only.
- **R-WID-4 (settings are optional).** Settings live in `.widger/config.json` at the repository
  root. Readers ignore keys they don't know, so a tool can add its own.

  | Key | Default | Meaning |
  |---|---|---|
  | `spec` | the newest version that the reader knows | the version of this page that the repository follows |
  | `idKey` | `x-widger-id` | the frontmatter key that holds the ID; dots reach into nested keys (`x-example.id`) |
  | `bases` | found by R-WID-3 | the knowledge bases, each an object with a `path` |
  | `exclude` | none | folders and files to leave out, as patterns from the repository root with `*`, `**` and `?` |
  | `pathFields` | OKF's own | more frontmatter fields that hold paths, such as `x-example.editions[].resource` |
  | `types` | none | page type → JSON Schema file ([R-WID-14](#5-types-and-components)) |
  | `components` | none | description files for the viewer's own components ([R-WID-15](#5-types-and-components)) |
  | `index` | `manual` | who writes `index.md`: `manual` or `generated` ([R-WID-16](#6-index-files)) |

  An entry in `bases` may set `exclude`, `pathFields`, `types`, `components` and `index` for itself.
  Its value replaces the repository's.

  ```json
  {
    "spec": "1.0",
    "idKey": "x-example-id",
    "bases": [
      { "path": "docs/knowledge" },
      { "path": "support/knowledge", "types": { "Source": ".widger/types/source.schema.json" } }
    ]
  }
  ```

## 2. Page IDs

- **R-WID-5 (stored in the page).** A page's ID is one plain value on one line of its
  frontmatter, under `idKey`. It is independent of the page's path, title and type. OKF's own
  "concept ID" is the path, and stays that; this ID is a separate thing. A page without one is still a
  page, and gets one later.
- **R-WID-6 (form).** An ID is 1 to 128 letters, digits, `.`, `_` and `-`, and starts with a letter or
  digit, so IDs that a project already has can stay. New IDs are 10 random characters: a letter, then
  nine letters or digits, from `bcdfghjkmnpqrstvwxz0123456789`. There are no vowels, so an ID can't
  spell a word, and no `l`, which looks like `1`.
- **R-WID-7 (unique in the repository).** No two pages share an ID, across all knowledge bases in
  the repository. IDs that differ only in case count as the same. A copied page needs a new ID.
- **R-WID-8 (never changed or reused).** An ID stays with its page through edits, moves, renames
  and a change between `.md` and `.mdx`.
- **R-WID-9 (retire, don't delete).** A page that is no longer needed stays, with OKF's
  `status: deprecated`, and `superseded_by` if another page replaces it (OKF §5.4). If its text must go,
  the text is removed and the frontmatter stays. For merged pages, one keeps its ID and the others
  are deprecated. For a split page, the original keeps its ID.

## 3. Links

- **R-WID-10 (path links are the default).** Pages link to each other with ordinary Markdown
  links, relative or starting with `/` for the knowledge base's root (OKF §6). They work on
  GitHub, in Grove and in every OKF tool. A page may also link to any other file in the
  repository. IDs are for references from outside, and for `PageLink`.
- **R-WID-11 (`PageLink`).** In a `.mdx` page, a link may also carry the target's ID:

  ```mdx
  See <PageLink id="k7m2p9xq4t">[Stubbed fetch](../lessons/stubbed-fetch.md#why)</PageLink> first.
  ```

  - It wraps exactly one Markdown link, and `id` is a literal string.
  - The target is a page in the same knowledge base.
  - **The ID decides.** The path is a copy for readers that don't know `PageLink`; a `#section`
    stays on the path.
  - A viewer opens the page with that ID, and falls back to the path. A viewer without the
    component shows the ordinary link.

  Its purpose is to survive a move made by hand: a path link is then broken, while an ID
  still says which page was meant.
- **R-WID-12 (path fields).** The fields in `pathFields` hold paths, like OKF's own (`resource`,
  `sources[].resource`, `computation`, `executor.resource`, `attester.resource` and `superseded_by`),
  and follow the same rules (OKF §6.2).

## 4. MDX

- **R-WID-13 (pages hold content, not code).** A `.mdx` page may use Markdown, GitHub tables and
  footnotes, and component tags with literal attributes. It has no `import`, no `export` and no
  `{…}` expression, including `{/* comments */}`. So a viewer can show it without running anything
  that the page contains.

## 5. Types and components

- **R-WID-14 (types).** A repository may give a page type a JSON Schema, which the frontmatter of
  every page of that type must satisfy. Types without a schema are always allowed.
- **R-WID-15 (components).** A component description file lists components and their properties.
  The format is the one [Grove](https://github.com/immediately-run/grove) uses for its own
  components, `viewer.manifest.json`, with one added property type, `page-id`: the ID of a page in the
  same knowledge base.
  - **Libraries.** A knowledge base that opens in Grove can name component libraries in its
    `immediately.run.json`, each pinned to a commit. The repository keeps a copy of each one's
    description file as `.widger/libraries/<name>@<commit>.json`.
  - **The viewer's own components** come from the files in `components`.
  - `PageLink` is built in and needs no file.

## 6. Index files

- **R-WID-16 (written by hand or generated).** With `index: manual`, people and agents write the
  `index.md` files. With `index: generated`, a tool owns the body of every `index.md` in that knowledge
  base, and changes made by hand are lost, except the descriptions of folders. There is one per folder
  that holds pages, listing each page and subfolder with its description, in OKF's form (OKF §8), sorted
  by title. A page's description comes from its frontmatter, with its `status` in front unless that is
  `stable`. A folder's description is the text after its entry, because OKF has no other place for it.

## 7. Valid knowledge bases

- **R-WID-27 (valid).** A knowledge base is valid in this format when:
  1. it is a conformant OKF 0.3 bundle, and declares no other `okf_version`;
  2. the settings can be read, and say what R-WID-4 allows;
  3. every page ID has the form of R-WID-6 and is unique (R-WID-7);
  4. every `.mdx` page follows R-WID-13, and every `PageLink` follows R-WID-11;
  5. every page satisfies its type's schema (R-WID-14), and every described component is used as its
     description says (R-WID-15).

  As in OKF, a broken link doesn't make it invalid, and neither does a page without an ID. A tool may be
  stricter: `widger check` [reports both](spec/TOOL_SPEC.md#1-checks).

## 8. Versions

- **R-WID-26 (versions).** This page has a version, `MAJOR.MINOR`, separate from any tool's. A
  major version may make a valid knowledge base invalid; a minor one may not. The tag
  `spec-v<version>` marks each version's text. A new OKF version is adopted by a new version of
  this page.

## Not in the format

| Left out | Because |
|---|---|
| Rules written as code | JSON Schema covers types, and nobody should have to run a repository's code to read it |
| Links between repositories | nothing in the repository can check them |
| Whether a page is true, or who verified it | OKF records it (OKF §5.2); people judge it |
| OKF before 0.3 | the knowledge bases it is built for don't use it |
| `.mdx` wikis that aren't OKF | they have their own format |

## Credits

The [Open Knowledge Format](https://github.com/open-knowledge-format/open-knowledge-format) (OKF) comes from
Google and its contributors, and is published under the Apache License 2.0. It defines almost everything that is in a
page here. This page is an independent extension, which OKF's authors haven't reviewed or endorsed.
An addition that proves useful to others belongs in OKF, and this page would then drop its own version of it.

The idea of a small format with an optional tool comes from [Dibber](https://github.com/immediately-run/dibber),
which does the same for tickets.
