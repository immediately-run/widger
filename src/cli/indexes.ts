// The `index` command ([WID-9](../../tickets/WID-9.md)).
import { parseArgs } from 'node:util';
import { generateIndexes } from '../indexes.ts';
import { readRepository } from '../repository.ts';
import { describeChange } from './diff.ts';
import { findRoot, readFiles, writeChanges } from './git.ts';
import { UsageError } from './usage.ts';
import type { Output } from './usage.ts';

export function runIndex(args: string[], folder: string): Output {
  const { values } = parseArgs({ args, options: { 'dry-run': { type: 'boolean' } } });
  const root = findRoot(folder);
  const files = readFiles(root);
  if (!readRepository(files).bases.some((base) => base.settings.index === 'generated')) {
    throw new UsageError('No knowledge base here has generated index files. Set "index": "generated" in .widger/config.json, and widger index replaces every index.md in it');
  }
  const { changes, removed } = generateIndexes(files);
  if (changes.length + removed.length === 0) return { code: 0, stdout: 'Every index is up to date' };
  if (values['dry-run']) {
    const texts = new Map(files.map((file) => [file.path, file.text ?? undefined]));
    return { code: 0, stdout: [...changes.map((change) => describeChange(texts.get(change.path), change)), ...removed.map((path) => `${path} (deleted)`)].join('\n') };
  }
  writeChanges(root, files, { changes, removed });
  return { code: 0, stdout: [...changes.map(({ path }) => `${path}: written`), ...removed.map((path) => `${path}: deleted, because nothing else was in the folder`)].join('\n') };
}
