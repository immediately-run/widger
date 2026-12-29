// What the commands share ([WID-3](../../tickets/WID-3.md)).

/** What a command prints, and its exit code. */
export interface Output {
  code: 0 | 1 | 2;
  stdout?: string;
  stderr?: string;
}

/** The command can't run as it was asked to. The message says why. */
export class UsageError extends Error {}

export function count(n: number, noun: string): string {
  return `${n} ${noun}${n === 1 ? '' : 's'}`;
}

export const HELP = `Usage: widger <command> [options]

Checks and edits the knowledge bases in a Git repository. Paths are relative to the
current folder. No command commits, pushes or uses the network.

Commands:
  init FOLDER              make a folder a knowledge base, and add what agents need: a section
                           in AGENTS.md and three skills
    --grove                also add what Grove needs to open it on immediately.run
  check                    report what is wrong, in every knowledge base
    --against REF          also report page IDs that were there when this branch left REF
    --fix                  first add missing IDs and correct the paths in PageLinks
    --strict               count warnings as errors
    --json                 print the findings as JSON
  list                     list pages
    --id ID --type TYPE --tag TAG --status STATUS --base FOLDER
    --json                 print the pages as JSON
  new PATH                 write a page with a new ID
    --type TYPE --title TITLE
    --field NAME=VALUE     set another field; can be repeated
    --dry-run              show the page and write nothing
  set PATH NAME=VALUE ...  change frontmatter fields of one page
    --unset NAME           remove a field; can be repeated
    --dry-run              show the change and write nothing
  move FROM TO             move or rename a page or folder, and correct every link to it
                           TO is the new path; with / at the end, the folder to put it in
    --stub                 leave a deprecated page at the old path that points to the new one
    --dry-run              show the changes and write nothing
  index                    rewrite the index files where the settings have "index": "generated"
    --dry-run              show the changes and write nothing

A NAME can reach into nested fields with dots. A VALUE is text, a number, true or false,
or a list such as '[a, b]'.

Exit codes of check: 0 no errors, 1 errors found, 2 it could not run.
Exit codes of the others: 0 done, 1 list --id found no page, 2 nothing was changed.
The rules: https://github.com/immediately-run/widger/blob/main/spec/TOOL_SPEC.md`;
