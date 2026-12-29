# Widger — knowledge bases in Git

**Version:** 1.0 draft · **Status:** accepted, being built · **Updated:** 2026-12-29

**Widger** is a way of keeping knowledge bases in a Git repository, and a tool that checks and
reorganizes them. A knowledge base is a folder of Markdown pages in Google's
[Open Knowledge Format](https://github.com/open-knowledge-format/open-knowledge-format/blob/main/SPEC.md)
(OKF) 0.3. Widger adds what OKF leaves open: an ID that stays with a page when it moves, several
knowledge bases in one repository, MDX pages, and commands that change pages without breaking links.

A widger is the hand tool gardeners pair with a dibber. The dibber makes the hole; the widger
lifts seedlings and moves them without harming the roots. Widger does for knowledge bases what
[Dibber](https://github.com/immediately-run/dibber) does for tickets.

**What it is not.** Widger is not a new page format, a wiki, a search engine or a service. OKF
defines the pages, and Git keeps the history. [Out of scope](#out-of-scope) has the full list.

**How to read this page.** The rules are numbered `R-WID-n`. An ID is never reused. "The tool"
means the `widger` command and its library; "a page" is defined in [R-WID-2](#1-the-knowledge-base).

## Without the tool

A knowledge base is useful with only Git and a text editor:

- **Find an answer:** start at the knowledge base's `index.md` and follow links, or use `grep`.
- **Find a page by ID:** `grep -rn "k7m2p9xq4t" .`
- **Add a page:** write a `.md` file with a `type`, and link to it from `index.md`. The ID can be
  left out; `widger check --fix` adds it later.
- **Replace a page:** write the new page, and set `status: deprecated` and `superseded_by` in the
  old one's frontmatter.
- **Move a page:** move the file, then correct the links to it. This is the step the tool is
  most useful for.

`widger init` adds a short section to `AGENTS.md` that says this and names each knowledge base.

## 1. The knowledge base

- **R-WID-1 (a folder in OKF 0.3).** A knowledge base is one folder that follows OKF 0.3. Where
  this page says nothing, OKF decides. Everything Widger adds is an OKF extension, so other OKF
  tools can still read the `.md` pages.
- **R-WID-2 (pages).** A page is a `.md` or `.mdx` file whose frontmatter has a non-empty `type`.
  - `index` and `log` are reserved names in both extensions, and are never pages.
  - `.md` is the default. `.mdx` is for pages that use components.
  - OKF counts only `.md` files as concepts, so **other OKF tools treat `.mdx` pages as plain
    files**. `check` says how many pages this affects.
- **R-WID-3 (several per repository).** A repository may hold any number of knowledge bases.
  Without settings, a folder is one when its `index.md` has `okf_version` in its frontmatter.
  With `bases` in the settings, exactly the listed folders are. A knowledge base inside another
  is separate: its files belong to the inner one only.
- **R-WID-4 (settings are optional).** Settings live in `.widger/config.json` at the repository
  root. Readers ignore keys they don't know.

  | Key | Default | Meaning |
  |---|---|---|
  | `spec` | the tool's version | the version of this page that the repository follows |
  | `idKey` | `x-widger-id` | the frontmatter key that holds the ID; dots reach into nested keys (`x-example.id`) |
  | `bases` | found by R-WID-3 | the knowledge bases, each an object with a `path` |
  | `exclude` | none | folders and files to leave out, as patterns from the repository root with `*`, `**` and `?` |
  | `pathFields` | OKF's own | more frontmatter fields that hold paths, such as `x-example.editions[].resource` |
  | `types` | none | page type → JSON Schema file ([R-WID-14](#5-types-and-components)) |
  | `components` | none | description files for the viewer's own components ([R-WID-15](#5-types-and-components)) |
  | `index` | `manual` | who writes `index.md`: `manual` or `generated` ([R-WID-16](#6-index-files)) |
  | `rules` | [the table](#7-checks) | rule name → `error`, `warning` or `off` |

  An entry in `bases` may set `exclude`, `pathFields`, `types`, `components`, `index` and `rules`
  for itself. Its value replaces the repository's, except in `rules`, where only the rules it
  names change.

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
  "concept ID" is the path, and stays that; Widger's ID is a separate thing.
- **R-WID-6 (form).** The tool writes 10 random characters: a letter, then nine letters or
  digits, from `bcdfghjkmnpqrstvwxz0123456789`. There are no vowels, so an ID can't spell a word,
  and no `l`, which looks like `1`. Readers accept any ID of 1 to 128 letters, digits, `.`, `_`
  and `-` that starts with a letter or digit, so existing IDs stay valid.
- **R-WID-7 (unique in the repository).** No two pages share an ID, across all knowledge bases in
  the repository. IDs that differ only in case count as the same. A copied page needs a new ID.
- **R-WID-8 (never changed or reused).** An ID stays with its page through edits, moves, renames
  and a change between `.md` and `.mdx`. `set` refuses to change one.
- **R-WID-9 (retire, don't delete).** A page that is no longer needed stays, with OKF's
  `status: deprecated`, and `superseded_by` if another page replaces it. If its text must go, the
  text is removed and the frontmatter stays. For merged pages, one keeps its ID and the others
  are deprecated. For a split page, the original keeps its ID.

## 3. Links

- **R-WID-10 (path links are the default).** Pages link to each other with ordinary Markdown
  links, relative or starting with `/` for the knowledge base's root, as OKF says. They work on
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

  Its purpose is to survive a move made without the tool: a path link is then broken, while an ID
  still says which page was meant.
- **R-WID-12 (path fields).** Frontmatter fields that hold paths are links too: OKF's own
  (`resource`, `sources[].resource`, `computation`, `executor.resource`, `attester.resource`,
  `superseded_by`) and those in `pathFields`. They are checked and rewritten like links.

## 4. MDX

- **R-WID-13 (pages hold content, not code).** A `.mdx` page may use Markdown, GitHub tables and
  footnotes, and component tags with literal attributes. It has no `import`, no `export` and no
  `{…}` expression, including `{/* comments */}`. Grove's safe mode shows those as plain text, so
  such a page would read differently in the two modes.

  Every `.md` page is also checked against this rule, with a warning, so that a knowledge base can
  move to Grove without repairs. The usual causes are `<!-- comments -->`, `<https://…>` links,
  `<br>` and unescaped braces.

## 5. Types and components

- **R-WID-14 (types).** A repository may give a page type a JSON Schema, which the frontmatter of
  every page of that type must satisfy. Types without a schema are always allowed. A schema is
  the only way to add a rule: a repository can't supply code for `check` to run.
- **R-WID-15 (components).** A component description file lists components and their properties.
  The format is the one [Grove](https://github.com/immediately-run/grove) uses for its own
  components, `viewer.manifest.json`, with one added property type, `page-id`. Widger reads
  component names, property types and which properties are required, and runs no component code.
  - **Libraries.** A knowledge base that opens in Grove can name component libraries in its
    `immediately.run.json`, each pinned to a commit. The repository keeps a copy of each one's
    description file as `.widger/libraries/<name>@<commit>.json`. When the copy for the pinned
    commit is missing, `check` reports it and prints the command that downloads it. `check`
    itself stays off the network.
  - **The viewer's own components** come from the files in `components`. They have no pin, so
    `check` can't tell when such a copy is out of date.
  - `PageLink` is built in and needs no file.
  - A property of type `page-id` must hold the ID of a page in the same knowledge base.
  - When `components` lists no file, unknown components are not reported, because Widger can't
    know what the viewer offers.

## 6. Index files

- **R-WID-16 (written by hand or generated).** With `index: manual`, the tool never rewrites the
  structure of an `index.md`; `move` only corrects links in it. With `index: generated`, the tool
  owns the body of every `index.md` in that knowledge base: one per folder that holds pages,
  listing each page and subfolder with its description, in OKF's form, sorted by title. The root
  file's frontmatter is kept. A page's description comes from its frontmatter, with its `status`
  in front unless that is `stable`. A folder has no place of its own for a description, so the
  text that somebody wrote after its entry is kept. An `index.md` in a folder without
  pages stays as it is, and is deleted when nothing else is in the folder.

## 7. Checks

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

  External URLs are never fetched. Links inside code are ignored.
- **R-WID-18 (lost IDs).** `check --against <ref>` compares with the commit where the branch left
  `<ref>`, and reports each ID that has disappeared since. CI runs it against the main branch, so
  that a rewrite can't silently drop an ID.
- **R-WID-19 (`--fix` makes two repairs).** `check --fix` adds missing IDs, and corrects the path
  in a stale `PageLink`. Each has one right answer. It changes nothing else.
- **R-WID-20 (exit codes).** 0: no errors. 1: errors found. 2: the check couldn't run. With
  `--strict`, warnings count as errors. `--json` prints the findings as data.

## 8. Commands

- **R-WID-21 (the commands).** Seven, and no more in 1.0:

  | Command | Does |
  |---|---|
  | `init` | makes a folder a knowledge base, and adds the `AGENTS.md` section and the skills. `--grove` also adds the files that let Grove open it. Changes no existing page. |
  | `check` | reports findings ([Checks](#7-checks)) |
  | `list` | lists pages, by `--id`, `--type`, `--tag`, `--status` or `--base`; `--json` for data |
  | `new` | writes a page with a new ID, from a type, title and path |
  | `set` | changes frontmatter fields of one page |
  | `move` | moves or renames a page or folder, and updates every link to it |
  | `index` | rewrites generated index files |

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
  reorganize. They work without the tool, and use it when it is there.

## 9. The library

- **R-WID-25 (files in, edits out).** Every command except `init` is also a function in the
  library. It takes a set of files and settings, and returns findings or edits. It doesn't read
  or write files, run Git or use Node's own modules, so it works in a browser, including an
  immediately.run app. The caller supplies the files, the base branch's IDs for R-WID-18, and the
  random source for new IDs.

## 10. Versions

- **R-WID-26 (versions).** This page has a version, `MAJOR.MINOR`, separate from the tool's. A
  major version may make a valid knowledge base invalid; a minor one may not. The tag
  `spec-v<version>` marks each version's text. A new OKF version is adopted by a new version of
  this page.

## Out of scope

| Not in Widger | Because |
|---|---|
| Search, embeddings, graph views | `grep`, Grove and agents cover them |
| A viewer, or loading component libraries | Grove's job |
| Importers, summaries, any AI call | each project's own pipeline |
| Fetching external links | slow, and it makes results change from run to run |
| Checking whether a page is true, or who verified it | OKF records it; people judge it |
| Commits, pull requests, publishing | Git and the project's own process |
| Rules written as code | JSON Schema covers types; new general rules belong in Widger |
| Links between repositories | nothing in the repository can check them |
| OKF before 0.3 | the knowledge bases it is built for don't use it |
| Existing `.mdx` wikis that aren't OKF | they have their own format and checks |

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
11. **Every check is tested.** Each rule in [Checks](#7-checks) has at least one example that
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
