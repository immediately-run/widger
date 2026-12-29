// Checks that a move changes no link's meaning ([WID-8](../tickets/WID-8.md)). `npm test` uses it on samples,
// and test/live/moves.ts on the knowledge bases of real repositories.
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { afterMove, check, move, readRepository } from '../src/index.ts';
import type { FileInput } from '../src/index.ts';
import { baseOf, referencesOf } from '../src/links.ts';
import type { Reference } from '../src/links.ts';
import { causedByMove } from '../src/move.ts';
import { exists, markdownAt } from '../src/repository.ts';
import type { Repository } from '../src/repository.ts';

/** The links in the files of one repository, for as long as a file's path and text stay the same. It can have thousands. */
export type KnownLinks = Map<string, { text: string; references: readonly Reference[] }>;

function referencesAt(repository: Repository, path: string, known: KnownLinks): readonly Reference[] {
  const text = repository.files.get(path);
  const kept = known.get(path);
  if (typeof text === 'string' && kept?.text === text) return kept.references;
  const file = markdownAt(repository, path);
  const references = file ? referencesOf(file, baseOf(repository, path)) : [];
  if (typeof text === 'string') known.set(path, { text, references });
  return references;
}

/** Every link that leads to something, by the file it is in. The paths are those from before the move. */
function linksOf(input: readonly FileInput[], before: (path: string) => string, known: KnownLinks): Record<string, string[]> {
  const repository = readRepository(input);
  return Object.fromEntries(
    [...repository.files.keys()].map((path) => {
      const targets = referencesAt(repository, path, known).map(({ target, url }) => (target.kind === 'path' && exists(repository, target.path) ? `${before(target.path)}#${target.section ?? ''}` : url));
      return [before(path), targets] as const;
    }).sort(([a], [b]) => (a < b ? -1 : 1)),
  );
}

const undo = (from: string, to: string) => (path: string): string => (path === to || path.startsWith(`${to}/`) ? from + path.slice(to.length) : path);

/** Move, check that nothing else changed its meaning, and return the files. */
export function moveSafely(input: readonly FileInput[], from: string, to: string, warnings: readonly string[] = [], known: KnownLinks = new Map()): FileInput[] {
  const edits = move(input, from, to, { random: randomBytes });
  const result = afterMove(input, edits);
  const [before, now] = [check(input), check(result)];
  const caused = causedByMove(before, now, undo(to, from));
  assert.deepEqual(caused.map((finding) => finding.rule), warnings, `${from} -> ${to} gives no new findings`);
  assert.deepEqual(edits.findings, caused);
  assert.deepEqual(linksOf(result, undo(from, to), known), linksOf(input, (path) => path, known), `${from} -> ${to} keeps every link`);
  return result;
}

/** Move a page to a new folder of its knowledge base and back. */
export function moveThereAndBack(input: readonly FileInput[], { path, base }: { path: string; base: string }, known?: KnownLinks): void {
  const there = `${base ? `${base}/` : ''}moved here/(1)/${path.slice(path.lastIndexOf('/') + 1)}`;
  const back = moveSafely(moveSafely(input, path, there, [], known), there, path, [], known);
  assert.deepEqual(back.map((file) => file.path).sort(), input.map((file) => file.path).sort());
}
