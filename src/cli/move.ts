// The `move` command ([WID-8](../../tickets/WID-8.md)).
import { randomBytes } from 'node:crypto';
import { basename } from 'node:path';
import { parseArgs } from 'node:util';
import { move } from '../move.ts';
import { describeFinding } from './check.ts';
import { describeChange } from './diff.ts';
import { findRoot, fromRoot, readFiles, writeChanges } from './git.ts';
import { count, UsageError } from './usage.ts';
import type { Output } from './usage.ts';

export function runMove(args: string[], folder: string): Output {
  const { values, positionals } = parseArgs({ args, allowPositionals: true, options: { stub: { type: 'boolean' }, 'dry-run': { type: 'boolean' } } });
  const [typedFrom, typedTo, ...more] = positionals;
  if (typedFrom === undefined || typedTo === undefined || more.length > 0) throw new UsageError('Usage: widger move FROM TO [--stub] [--dry-run]');
  const root = findRoot(folder);
  const files = readFiles(root);
  const from = fromRoot(root, folder, typedFrom);
  const to = fromRoot(root, folder, typedTo.endsWith('/') ? typedTo + basename(from) : typedTo);
  const { moves, changes, htmlLinks, brokenBefore, findings } = move(files, from, to, { stub: values.stub === true, random: randomBytes });

  const notes = [
    ...htmlLinks.map(({ path, line, url }) => `${path}:${line}: correct the HTML link "${url}" by hand`),
    ...brokenBefore.map(({ path, line, url }) => `${path}:${line}: the link "${url}" was broken already`),
    ...(findings.length > 0 ? ['widger check now reports:', ...findings.map(describeFinding)] : []),
  ];
  const stderr = notes.length > 0 ? { stderr: notes.join('\n') } : {};
  if (values['dry-run']) {
    const oldPaths = new Map(moves.map((entry) => [entry.to, entry.from]));
    const texts = new Map(files.map((file) => [file.path, file.text ?? undefined]));
    const stubbed = new Set(moves.map((entry) => entry.from));
    const parts = changes.map((change) => describeChange(stubbed.has(change.path) ? undefined : texts.get(oldPaths.get(change.path) ?? change.path), change));
    return { code: 0, stdout: [...moves.map((entry) => `${entry.from} -> ${entry.to}`), ...parts].join('\n'), ...stderr };
  }
  writeChanges(root, files, { changes, moves });
  const corrected = changes.filter((change) => !moves.some((entry) => entry.from === change.path)).length;
  return { code: 0, stdout: `${from} -> ${to}: moved ${count(moves.length, 'file')}, corrected links in ${count(corrected, 'file')}`, ...stderr };
}
