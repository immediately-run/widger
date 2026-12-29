// The `widger` commands ([WID-3](../../tickets/WID-3.md)).
import { randomBytes } from 'node:crypto';
import { parseArgs } from 'node:util';
import { check } from '../check.ts';
import type { CheckResult, Finding } from '../check.ts';
import { SettingsError } from '../settings.ts';
import { withChanges } from '../files.ts';
import { fix } from '../fix.ts';
import { findRoot, idsAtBase, readFiles, writeChanges } from './git.ts';
import { HELP, UsageError } from './usage.ts';

export interface Output {
  code: 0 | 1 | 2;
  stdout?: string;
  stderr?: string;
}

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
    if (error instanceof UsageError || isParseArgsError(error)) return { code: 2, stderr: `widger: ${error.message}` };
    // Anything else is a fault in Widger or on the disk. It also means that the command didn't run.
    return { code: 2, stderr: `widger: ${error instanceof Error ? (error.stack ?? error.message) : String(error)}` };
  }
}

const COMMANDS: Record<string, (args: string[], folder: string) => Output> = { check: runCheck };

function runCheck(args: string[], folder: string): Output {
  const { values } = parseArgs({
    args,
    options: { against: { type: 'string' }, fix: { type: 'boolean' }, strict: { type: 'boolean' }, json: { type: 'boolean' } },
  });
  const root = findRoot(folder);
  let files = readFiles(root);
  const baseIds = values.against === undefined ? undefined : idsAtBase(root, values.against);
  const changes = values.fix ? fix(files, { random: randomBytes }) : [];
  if (changes.length > 0) {
    writeChanges(root, files, changes);
    files = withChanges(files, changes);
  }
  const result = check(files, baseIds ? { baseIds } : {});
  if (result.bases.length === 0) {
    throw new UsageError('There is no knowledge base in this repository: no index.md with okf_version in its frontmatter');
  }
  const fixed = changes.map((change) => change.path);
  const failed = result.errors > 0 || (values.strict === true && result.warnings > 0);
  return { code: failed ? 1 : 0, stdout: values.json ? JSON.stringify(values.fix ? { ...result, fixed } : result, null, 2) : [...fixed.map((path) => `${path}: repaired`), describe(result)].join('\n') };
}

function describe(result: CheckResult): string {
  const lines = result.findings.map(({ path, line, severity, message, rule }: Finding) => `${path}${line === undefined ? '' : `:${line}`}: ${severity}: ${message} [${rule}]`);
  const pages = result.bases.reduce((sum, base) => sum + base.pages, 0);
  const mdxPages = result.bases.reduce((sum, base) => sum + base.mdxPages, 0);
  if (lines.length > 0) lines.push('');
  lines.push(`${count(result.errors, 'error')} and ${count(result.warnings, 'warning')} in ${count(pages, 'page')}, in ${count(result.bases.length, 'knowledge base')}.`);
  if (mdxPages > 0) lines.push(`Other OKF tools treat ${count(mdxPages, '.mdx page')} as plain files.`);
  return lines.join('\n');
}

function count(n: number, noun: string): string {
  return `${n} ${noun}${n === 1 ? '' : 's'}`;
}

function isParseArgsError(error: unknown): error is Error {
  return error instanceof Error && String((error as NodeJS.ErrnoException).code).startsWith('ERR_PARSE_ARGS');
}
