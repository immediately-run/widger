---
name: widger-reorganize
description: Move, rename, merge, split or retire pages in the repository's knowledge base without breaking links. Use when the user wants to tidy up or restructure a knowledge base, move or rename a page or folder, combine pages that overlap, or remove one that is out of date.
---

# Reorganize a knowledge base

Other pages, the code and people's bookmarks point to pages, by path or by ID. Reorganizing means
that each of those still leads to the right page afterwards.

## Before you start

- Run `widger check` and keep its output, so that you can tell what you caused.
- For more than a few pages, show the user the list of moves first.

## Move or rename

```
widger move docs/knowledge/stubs.md docs/knowledge/lessons/stubbed-fetch.md
widger move docs/knowledge/old-folder docs/knowledge/new-folder
```

This corrects every link to and from the pages, in the whole repository. `--dry-run` shows what it
would change. `--stub` leaves a short page at the old path that points to the new one: use it when
the knowledge base is also read from outside this repository. The command lists links that you have
to correct by hand.

Without the tool:

1. `git mv` the file. Leave its frontmatter as it is, above all the ID.
2. Find the links to it: `git grep -n 'stubs.md'`. Look in the whole repository, not only the
   knowledge base. Correct each one, in frontmatter such as `superseded_by` and `sources` too.
3. Correct the relative links inside the moved page.

## Merge, split and retire

- **Never delete a page or reuse its ID.** Somebody may still have the ID. Set `status: deprecated`
  instead: `widger set <page> status=deprecated superseded_by=<path of the page that replaces it>`.
- **Merge:** choose the page that stays, and move the text there. Deprecate the others, with
  `superseded_by`.
- **Split:** the original page keeps its ID and its main subject. The new pages get new IDs.
- **Text that has to go:** remove the text and keep the frontmatter.
- Correct the links that pointed to a retired page, so that they lead to its replacement.

## When you are done

- Update the `index.md` files, or run `widger index` if `.widger/config.json` has
  `"index": "generated"`.
- `widger check` must not report anything that it didn't before. `widger check --against origin/main`
  also reports IDs that are gone since then.
- Move pages in one commit, and change what they say in another. The history is easier to follow.

The tool is optional. Run it as `widger` if it is installed, or else as
`npx -y @immediately-run/widger`.
