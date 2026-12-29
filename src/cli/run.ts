// The `widger` commands ([WID-3](../../tickets/WID-3.md)).
import { EditError } from '../fields.ts';
import { SettingsError } from '../settings.ts';
import { runCheck } from './check.ts';
import { runIndex } from './indexes.ts';
import { runInit } from './init.ts';
import { runMove } from './move.ts';
import { runList, runNew, runSet } from './pages.ts';
import { HELP, UsageError } from './usage.ts';
import type { Output } from './usage.ts';

/** Run a command in a folder. Returns what to print and the exit code (R-WID-20). */
export function run(args: readonly string[], folder: string): Output {
  const [command, ...rest] = args;
  try {
    if (command === undefined) return { code: 2, stderr: HELP };
    if (command === 'help' || args.includes('--help') || args.includes('-h')) return { code: 0, stdout: HELP };
    const found = Object.hasOwn(COMMANDS, command) ? COMMANDS[command] : undefined;
    if (!found) throw new UsageError(`There is no command "${command}". Run widger --help for the list`);
    return found(rest, folder);
  } catch (error) {
    if (error instanceof SettingsError) return { code: 2, stderr: ['widger: the settings can\'t be used', ...error.problems.map((problem) => `  ${problem}`)].join('\n') };
    if (error instanceof UsageError || error instanceof EditError || isParseArgsError(error)) return { code: 2, stderr: `widger: ${error.message}` };
    // Anything else is a fault in Widger or on the disk. It also means that the command didn't run.
    return { code: 2, stderr: `widger: ${error instanceof Error ? (error.stack ?? error.message) : String(error)}` };
  }
}

export const COMMANDS: Record<string, (args: string[], folder: string) => Output> = {
  init: runInit,
  check: runCheck,
  list: runList,
  new: runNew,
  set: runSet,
  move: runMove,
  index: runIndex,
};

function isParseArgsError(error: unknown): error is Error {
  return error instanceof Error && String((error as NodeJS.ErrnoException).code).startsWith('ERR_PARSE_ARGS');
}
