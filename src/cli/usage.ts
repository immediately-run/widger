/** The command can't run as it was asked to. The message says why. */
export class UsageError extends Error {}

export const HELP = `Usage: widger <command> [options]

Checks the knowledge bases in a Git repository.

Commands:
  check            report what is wrong, in every knowledge base
    --against REF  also report page IDs that were there when this branch left REF
    --fix          first add missing IDs and correct the paths in PageLinks
    --strict       count warnings as errors
    --json         print the findings as JSON

Exit codes: 0 no errors, 1 errors found, 2 the command could not run.
The rules: https://github.com/immediately-run/widger/blob/main/SPEC.md`;
