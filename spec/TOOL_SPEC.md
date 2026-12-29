# The widger tool

**Status:** accepted, being built · **Updated:** 2026-12-29

This page specifies the `widger` command and its library. They check and reorganize knowledge bases in the
[Widger format](../SPEC.md), a small extension of Google's
[Open Knowledge Format](https://github.com/open-knowledge-format/open-knowledge-format/blob/main/SPEC.md) (OKF) 0.3.
The format has its own specification, because a knowledge base is useful without this tool and other tools can
read it. What a file may contain is said there, and what the command does is said here.

A widger is the hand tool gardeners pair with a dibber. The dibber makes the hole; the widger
lifts seedlings and moves them without harming the roots. Widger does for knowledge bases what
[Dibber](https://github.com/immediately-run/dibber) does for tickets.

**What it is not.** Widger is not a wiki, a search engine or a service. Git keeps the history.
[Out of scope](#out-of-scope) has the full list.

**How to read this page.** The rules are numbered `R-WID-n`. A number is never reused, and the format's
specification shares the series: R-WID-1 to R-WID-16, R-WID-26 and R-WID-27 are [there](../SPEC.md). This page has
no version of its own; it describes the tool at the same commit. `widger` says which version of the format it
follows in the `spec` setting that `init` writes.

## 1. Checks

- **R-WID-17 (the rules).** `check` reads every knowledge base and reports findings, each with a
  rule name, file, line and a sentence saying what to do.

  | Rule | Default | Reports |
  |---|---|---|
  | `frontmatter-invalid` | error | frontmatter that isn't valid YAML or has duplicate keys |
  | `okf-version` | error | an `okf_version` other than 0.3 |
  | `type-missing` | warning | a `.md` or `.mdx` file without `type`, except `home.mdx` and names starting with `_` |
  | `type-schema` | error | a page that doesn't satisfy its type's schema |
  | `path-case` | error | two paths that differ only in case |
  | `id-missing` | warning | a page without an ID |
  | `id-invalid` | error | an ID that breaks R-WID-6 |
  | `id-duplicate` | error | two pages with the same ID |
  | `id-removed` | error | an ID that the base branch has and this one doesn't (R-WID-18) |
  | `link-broken` | error | a link or path field whose file doesn't exist in the repository |
  | `link-section` | warning | a `#section` that the target page doesn't have |
  | `pagelink-invalid` | error | a `PageLink` that breaks R-WID-11, or an ID no page has |
  | `pagelink-stale` | error | a `PageLink` whose path isn't its page's path |
  | `mdx-invalid` | error | a `.mdx` page that breaks R-WID-13 |
  | `mdx-not-ready` | warning | a `.md` page that breaks R-WID-13 |
  | `library-undescribed` | error | a library with no description file for its pinned commit |
  | `component-unknown` | error | a component that no description file lists |
  | `component-props` | error | a missing, unknown or wrongly typed property |
  | `page-unlisted` | warning | a page that no `index.md` in its knowledge base links to |
  | `index-stale` | error | a generated `index.md` that is out of date |

  External URLs are never fetched. Links inside code are ignored. The setting `rules` maps a rule's name
  to `error`, `warning` or `off`, for the repository or for one entry in `bases`; the rules that it doesn't
  name keep their value.

  - **Stricter than the format.** OKF allows broken links, because a page may not be written yet. Inside one
    repository a broken link is nearly always a mistake, so `link-broken` is an error here.
  - **`mdx-not-ready`** checks `.md` pages against the rules for `.mdx`, so that a knowledge base can move to
    Grove without repairs. The usual causes are `<!-- comments -->`, `<https://…>` links, `<br>` and unescaped
    braces.
  - **`.mdx` pages are invisible to other OKF tools.** `check` says how many pages this affects.
- **R-WID-18 (lost IDs).** `check --against <ref>` compares with the commit where the branch left
  `<ref>`, and reports each ID that has disappeared since. CI runs it against the main branch, so
  that a rewrite can't silently drop an ID.
- **R-WID-19 (`--fix` makes two repairs).** `check --fix` adds missing IDs, and corrects the path
  in a stale `PageLink`. Each has one right answer. It changes nothing else.
- **R-WID-20 (exit codes).** 0: no errors. 1: errors found. 2: the check couldn't run. With
  `--strict`, warnings count as errors. `--json` prints the findings as data.
- **R-WID-29 (components and libraries).** `check` reads component names, property types and which properties
  are required from the description files, and runs no component code.
  - When the copy for a library's pinned commit is missing, `check` reports it and prints the command that
    downloads it. `check` itself stays off the network.
  - The files in `components` have no pin, so `check` can't tell when such a copy is out of date.
  - When `components` lists no file, unknown components are not reported, because Widger can't know what the
    viewer offers.

## 2. Commands

- **R-WID-21 (the commands).** Seven, and no more in 1.0:

  | Command | Does |
  |---|---|
  | `init` | makes a folder a knowledge base, and adds the `AGENTS.md` section and the skills. `--grove` also adds the files that let Grove open it. Changes no existing page. |
  | `check` | reports findings ([Checks](#1-checks)) |
  | `list` | lists pages, by `--id`, `--type`, `--tag`, `--status` or `--base`; `--json` for data |
  | `new` | writes a page with a new ID, from a type, title and path |
  | `set` | changes frontmatter fields of one page, but never its ID |
  | `move` | moves or renames a page or folder, and updates every link to it |
  | `index` | rewrites generated index files (R-WID-28) |

- **R-WID-22 (small, safe edits).** A command changes only the lines it has to: every other byte
  of a file stays the same, including frontmatter order, quoting and comments. It works out all
  edits before writing any, and writes none if one of them is impossible. It never commits,
  pushes or uses the network. `new`, `set`, `move` and `index` take `--dry-run`.
- **R-WID-23 (`move`).** After a move:
  - **Links to the page** are corrected in every Markdown file in the repository that Git doesn't
    ignore, inside a knowledge base or not. That includes images, reference-style links, path
    fields, `PageLink` paths and hand-written `index.md` files.
  - **Links from the page** are corrected for its new place.
  - Each link keeps its form (relative or from the root), its text and its `#section`.
  - A link that was already broken stays as it was, and is reported.
  - A change from `.md` to `.mdx` is a move, and so is a move to another knowledge base in the
    repository. In the second case, a `PageLink` to the page becomes a plain link.
  - `--stub` leaves a deprecated page at the old path that points to the new one, as OKF
    suggests. It has its own ID. This is for knowledge bases that are read outside the repository.

  `move` refuses a target that exists, or one outside a knowledge base. HTML links (`<a href>`)
  are not corrected; `move` lists the ones it finds.
- **R-WID-24 (skills).** `init` installs three agent skills: find an answer, write a page, and
  reorganize. They work without the tool, and use it when it is there. The section in `AGENTS.md` names each
  knowledge base, and says how to use it without the tool.
- **R-WID-28 (generated index files).** With `index: manual`, the tool never rewrites the structure of an
  `index.md`; `move` only corrects links in it. With `index: generated`, `index` writes the files as
  [R-WID-16](../SPEC.md#6-index-files) says. The root file's frontmatter is kept, and so is the text that
  somebody wrote after a folder's entry. An `index.md` in a folder without pages stays as it is, and is deleted
  when nothing else is in the folder.

## 3. The library

- **R-WID-25 (files in, edits out).** Every command except `init` is also a function in the
  library. It takes a set of files and settings, and returns findings or edits. It doesn't read
  or write files, run Git or use Node's own modules, so it works in a browser, including an
  immediately.run app. The caller supplies the files, the base branch's IDs for R-WID-18, and the
  random source for new IDs.

## Out of scope

| Not in Widger | Because |
|---|---|
| Search, embeddings, graph views | `grep`, Grove and agents cover them |
| A viewer, or loading component libraries | Grove's job |
| Importers, summaries, any AI call | each project's own pipeline |
| Fetching external links | slow, and it makes results change from run to run |
| Commits, pull requests, publishing | Git and the project's own process |
| Rules written as code | JSON Schema covers types; new general rules belong in Widger |

What the format leaves out, such as links between repositories, is [listed there](../SPEC.md#not-in-the-format).

## Definition of done for 1.0

*Accepted by the owner on 2026-12-29. This section leaves the page when 1.0 ships.*

1. **Real use.** `check` runs in CI on the five knowledge bases Widger is built for, with no
   errors, and with settings only: [Baton](https://github.com/immediately-run/baton)'s,
   [Gemini Wiki](https://github.com/neumark/gemini-wiki),
   [Vitrina](https://github.com/neumark/vitrina)'s, and two that share a private repository. No
   repository has code of its own for this.
2. **OKF.** Google's sample bundles pass with no errors.
3. **Moves.** For every page in those knowledge bases, a test moves it to another folder and back.
   After each move `check` reports nothing new, and every link leads to the same page as before.
4. **IDs.** An ID still finds its page after a move, a rename and a change to `.mdx`. In CI, a
   branch that drops or copies an ID fails.
5. **Moves without the tool.** After a plain `git mv`, `check --fix` repairs every `PageLink` to
   that page.
6. **Small edits.** `set` changes only the lines of the fields it was given.
7. **No tool.** An agent with only the repository and `AGENTS.md` can find an answer, add a page
   and mark one as replaced, and `check` then reports no errors.
8. **In the browser.** An immediately.run app checks a knowledge base and moves a page with the
   published library.
9. **Grove.** After `init --grove`, a knowledge base of `.md` pages opens in Grove with no page
   changed.
10. **Something is deleted.** Gemini Wiki's Python link checker is gone, replaced by `check`.
11. **Every check is tested.** Each rule in [Checks](#1-checks) has at least one example that
    passes and one that it reports. The knowledge bases in point 1 are meant to pass, so they
    can't show that a rule works.

Not needed for 1.0: Vitrina's upload code using the library, and a viewer that shows `PageLink`.
Until Grove can load one from a component library, a `PageLink` shows as an ordinary link.

## Building it

- It builds on [OKForest](https://github.com/okforest/cli)'s `@okforest/okf` and
  `@okforest/validate`, pinned to an exact version and used behind Widger's own functions, so
  they can be replaced. OKForest skips `.mdx` pages, so Widger maps them in.
- The npm package contains the code of the packages it uses, with their licenses, so installing it
  installs nothing else.
- Frontmatter parsing and heading IDs come from `@immediately-run/mdx-plugins`, so that `check`
  and Grove agree.
- It is published as `@immediately-run/widger`.
