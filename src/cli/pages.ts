// The `list`, `new` and `set` commands ([WID-7](../../tickets/WID-7.md)).
import { randomBytes } from 'node:crypto';
import { parseArgs } from 'node:util';
import { parse } from 'yaml';
import { causedBy, check } from '../check.ts';
import type { FrontmatterValue } from '../fields.ts';
import { withChanges } from '../files.ts';
import { baseOf } from '../links.ts';
import { listPages, newPage, setFields } from '../pages.ts';
import type { PageFilter } from '../pages.ts';
import { readRepository } from '../repository.ts';
import { describeFinding } from './check.ts';
import { describeChange } from './diff.ts';
import { findRoot, fromRoot, readFiles, writeChanges } from './git.ts';
import { UsageError } from './usage.ts';
import type { Output } from './usage.ts';

export function runList(args: string[], folder: string): Output {
  const text = { type: 'string' } as const;
  const { values } = parseArgs({ args, options: { id: text, type: text, tag: text, status: text, base: text, json: { type: 'boolean' } } });
  const { json, base, ...others } = values;
  const root = findRoot(folder);
  const filter: PageFilter = { ...others, ...(base === undefined ? {} : { base: fromRoot(root, folder, base) }) };
  const pages = listPages(readFiles(root), filter);
  const code = filter.id !== undefined && pages.length === 0 ? 1 : 0;
  if (json) return { code, stdout: JSON.stringify(pages, null, 2) };
  if (pages.length === 0) return { code, stderr: 'No page matches' };
  const line = ({ path, id, type, title, status }: (typeof pages)[number]): string =>
    [path, id ?? '-', type, ...(title === undefined ? [] : [title]), ...(status === 'stable' ? [] : [`(${status})`])].join('  ');
  return { code, stdout: pages.map(line).join('\n') };
}

export function runNew(args: string[], folder: string): Output {
  const { values, positionals } = parseArgs({
    args,
    allowPositionals: true,
    options: { type: { type: 'string' }, title: { type: 'string' }, field: { type: 'string', multiple: true }, 'dry-run': { type: 'boolean' } },
  });
  const [path, ...more] = positionals;
  if (path === undefined || more.length > 0 || values.type === undefined || values.title === undefined) {
    throw new UsageError('Usage: widger new PATH --type TYPE --title TITLE [--field NAME=VALUE] [--dry-run]');
  }
  const root = findRoot(folder);
  const files = readFiles(root);
  const page = { path: fromRoot(root, folder, path), type: values.type, title: values.title, fields: readFields(values.field ?? []) };
  const change = newPage(files, page, { random: randomBytes });
  if (values['dry-run']) return { code: 0, stdout: describeChange(undefined, change) };
  writeChanges(root, files, { changes: [change] });
  const base = baseOf(readRepository(files), change.path)!;
  const advice = base.settings.index === 'generated' ? 'Run widger index to list it.' : `Link to it from an index.md in ${base.path || 'the repository'}.`;
  return { code: 0, stdout: `${change.path}: written. ${advice}` };
}

export function runSet(args: string[], folder: string): Output {
  const { values, positionals } = parseArgs({ args, allowPositionals: true, options: { unset: { type: 'string', multiple: true }, 'dry-run': { type: 'boolean' } } });
  const [path, ...fields] = positionals;
  const unset = values.unset ?? [];
  if (path === undefined || fields.length + unset.length === 0) throw new UsageError('Usage: widger set PATH NAME=VALUE ... [--unset NAME] [--dry-run]');
  const root = findRoot(folder);
  const files = readFiles(root);
  const pagePath = fromRoot(root, folder, path);
  const change = setFields(files, pagePath, { ...readFields(fields), ...Object.fromEntries(unset.map((name) => [name, undefined])) });
  if (!change) return { code: 0, stdout: `${pagePath}: nothing to change` };
  if (values['dry-run']) return { code: 0, stdout: describeChange(files.find((file) => file.path === pagePath)?.text ?? undefined, change) };
  writeChanges(root, files, { changes: [change] });
  // The change is made as asked. Say so when it breaks a rule, such as the schema of the page's type.
  const caused = causedBy(check(files), check(withChanges(files, [change])));
  return { code: 0, stdout: `${pagePath}: changed`, ...(caused.length > 0 ? { stderr: ['widger check now reports:', ...caused.map(describeFinding)].join('\n') } : {}) };
}

/** These are always text in OKF, so `title=2026` is a title and not a number. */
const TEXT_FIELDS = new Set(['type', 'title', 'description', 'status', 'resource', 'superseded_by', 'computation']);

function readFields(texts: readonly string[]): Record<string, FrontmatterValue> {
  return Object.fromEntries(texts.map((text) => {
    const at = text.indexOf('=');
    if (at < 1) throw new UsageError(`"${text}" is not NAME=VALUE`);
    const name = text.slice(0, at);
    const value = text.slice(at + 1);
    return [name, TEXT_FIELDS.has(name) ? value : readValue(name, value)];
  }));
}

/** Text, unless it is written as a number, true, false, null, a list, a map or a quoted text. */
function readValue(name: string, text: string): FrontmatterValue {
  // A number that YAML would write in another way, such as 007 or 1.10, is text.
  const isNumber = text !== '' && String(Number(text)) === text && Number.isFinite(Number(text));
  if (!isNumber && !/^(["'[{]|(true|false|null)$)/.test(text)) return text;
  try {
    return parse(text) as FrontmatterValue;
  } catch (error) {
    throw new UsageError(`The value of ${name} can't be read: ${(error as Error).message.split('\n')[0]}`);
  }
}
