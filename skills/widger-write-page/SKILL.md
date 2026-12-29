---
name: widger-write-page
description: Write or correct a page in the repository's knowledge base, a folder of Markdown pages in Open Knowledge Format. Use when the user says "write this down", "add this to the knowledge base", "document this decision", when a page turns out to be wrong or out of date, or when the user wants an answer kept for next time.
---

# Write a page in a knowledge base

`AGENTS.md` names the knowledge bases of this repository. A page is one `.md` or `.mdx` file about
one subject, with a `type` in its frontmatter.

## Steps

1. **Look for a page on the subject first** (`git grep -il 'word' -- <folder>`). Correct or extend
   that one instead of writing a second.
2. **Choose its place and type** from the pages around it. Use a type that the knowledge base has
   already, if one fits.
3. **Write it.** With the tool, which gives the page its ID:

   ```
   widger new docs/knowledge/lessons/stubbed-fetch.md --type Lesson \
     --title "Stub fetch in tests" \
     --field "description=Why every test that calls the network needs a stub." \
     --field "tags=[testing]"
   ```

   Then replace the text under the frontmatter. Without the tool, write the file yourself:

   ```markdown
   ---
   type: Lesson
   title: Stub fetch in tests
   description: Why every test that calls the network needs a stub.
   tags: [testing]
   ---

   # Stub fetch in tests

   …
   ```

   Leave the ID out. `widger check --fix` adds it later. Never copy one from another page.
4. **Say where it comes from.** Link to the code, the pull request or the page behind each claim, or
   list them under `sources` in the frontmatter. Leave out what you can't support.
5. **Link to it** from the `index.md` of its folder, with its description, and from pages on related
   subjects. If `.widger/config.json` has `"index": "generated"`, run `widger index` instead of
   writing in `index.md`.
6. **Check it:** `widger check`. It must not report anything new.

## How to write links and MDX

- Link to other pages with ordinary relative links: `[Stub fetch](../lessons/stubbed-fetch.md)`.
- In a `.mdx` page, a link can also carry the ID of a page in the same knowledge base, so that it
  still works after somebody moves that page by hand:
  `<PageLink id="k7m2p9xq4t">[Stub fetch](../lessons/stubbed-fetch.md)</PageLink>`.
- Don't use `import`, `export`, `{…}`, `<!-- comments -->`, `<https://…>` or `<br>`, in `.md` pages
  either. Viewers that read pages as MDX can't show them.

## Rules

- **Never change an ID**, or give one page the ID of another.
- **Change fields without touching the rest:** `widger set <page> status=stable`, or edit only those
  lines.
- Keep passwords, keys and personal data out of pages.

The tool is optional. Run it as `widger` if it is installed, or else as
`npx -y @immediately-run/widger`.
