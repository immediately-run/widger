<img src="https://raw.githubusercontent.com/immediately-run/widger/main/icon.webp" alt="Widger's icon: the face of an owl in blue and teal" width="128">

# Widger

**Keep knowledge bases in Git, and reorganize them without breaking links.**

[Website](https://immediately-run.github.io/widger/) · [Set it up with a coding agent](docs/install.md)

A knowledge base is a folder of Markdown pages in Google's
[Open Knowledge Format](https://github.com/open-knowledge-format/open-knowledge-format) (OKF) 0.3.
Widger checks those pages, moves them, and corrects every link on the way. It adds what OKF leaves open:
an ID that stays with a page when it moves, several knowledge bases in one repository, and MDX pages.

It is a format and a command, not a wiki or a service. The format is a small extension of OKF with
[a specification of its own](SPEC.md), so the pages stay useful with only Git and a text editor, and other tools can
read them. Widger does for knowledge bases what [Dibber](https://github.com/immediately-run/dibber) does for tickets.

## Start

In a Git repository, with Node.js 22.18 or later:

```sh
npm install --global @immediately-run/widger
widger init docs/kb
widger new docs/kb/lessons/water-in-the-morning.md --type Lesson --title "Water in the morning"
widger check
```

Without installing it, write `npx -y @immediately-run/widger` in place of `widger`.

`init` also adds a short section to `AGENTS.md` and three skills, so that coding agents know how to use the pages.
[`examples/gardening`](examples/gardening/index.md) is a small knowledge base to look at.

## Commands

| Command | What it does |
|---|---|
| `widger init FOLDER` | makes a folder a knowledge base; `--grove` also lets [Grove](https://github.com/immediately-run/grove) open it |
| `widger check` | reports broken links, missing fields, wrong or repeated IDs and more; `--fix` corrects what is certain |
| `widger list` | lists pages, by ID, type, tag or status |
| `widger new PATH` | writes a page with a new ID |
| `widger set PATH NAME=VALUE` | changes frontmatter fields, and leaves the rest of the file as it is |
| `widger move FROM TO` | moves a page or a folder and corrects every link to it |
| `widger index` | rewrites the index files, for knowledge bases that want them generated |

The commands that write take `--dry-run`, apart from `init` and `check --fix`. None of them commits, pushes or uses
the network. `widger --help` lists the options.

In CI, `widger check --against origin/main` also reports page IDs that a branch lost.

## Settings

`.widger/config.json` holds them, and most knowledge bases need none beyond the folder. They can require fields
for a type of page, turn rules off or up, name more fields that hold paths, and keep another tool's ID field.

## The specifications

- **[The format](SPEC.md):** what is in the files. It adds page IDs, settings, MDX pages and a few smaller things to
  Google's OKF 0.3, and says what other OKF tools make of each.
- **[The tool](spec/TOOL_SPEC.md):** what each command and each check does.

## As a library

Files in, findings and edits out. It needs no Node.js, so it also works in a browser:

```ts
import { check, move } from '@immediately-run/widger';

const files = [{ path: 'kb/index.md', text: '---\nokf_version: "0.3"\n---\n' }];
const { errors, findings } = check(files);
```

[`examples/check-app`](examples/check-app) is an [immediately.run](https://immediately.run) app that uses it.

## Work on Widger

`npm ci` and `npm test`. The work is kept as [Dibber](https://github.com/immediately-run/dibber) tickets in
[`tickets/`](tickets). `npm run test:live` runs the slower trials, which need a browser, the network and Claude Code.

Widger builds on [OKForest](https://github.com/okforest/cli) and the [unified](https://unifiedjs.com) Markdown parser.
It is licensed under [Apache 2.0](LICENSE); the npm package lists the licenses of the code it contains.
