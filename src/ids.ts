// Page IDs (SPEC.md R-WID-5 to R-WID-8, [WID-4](../tickets/WID-4.md)).
import { isScalar } from 'yaml';
import { insertLine } from './fields.ts';
import type { FileInput } from './files.ts';
import { frontmatterBlock } from './frontmatter.ts';
import { readMarkdown, readRepository } from './repository.ts';
import type { MarkdownFile, Repository } from './repository.ts';
import type { Settings } from './settings.ts';

/** Where an ID is. */
export interface PageId {
  id: string;
  /** The page, from the repository root. */
  path: string;
}

/** What a page has under the ID key. `missing` means that the key isn't there at all. */
export type IdState = { state: 'missing' } | { state: 'invalid'; value: unknown } | { state: 'valid'; id: string };

/** Gives that many random bytes, such as `(count) => crypto.getRandomValues(new Uint8Array(count))`. */
export type RandomBytes = (count: number) => Uint8Array;

const VALID_ID = /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/;

export function readId(file: MarkdownFile, idKey: string): IdState {
  if (file.bodyStart === 0 || file.error) return { state: 'missing' };
  const { document } = frontmatterBlock(file);
  const keys = idKey.split('.');
  if (!document.hasIn(keys)) return { state: 'missing' };
  const node = document.getIn(keys, true);
  if (!isScalar(node)) return { state: 'invalid', value: document.getIn(keys) };
  // The text as written, because YAML reads an ID such as 007 as the number 7.
  const written = typeof node.value === 'number' ? node.source : node.value;
  const onOneLine = node.type !== 'BLOCK_FOLDED' && node.type !== 'BLOCK_LITERAL';
  return typeof written === 'string' && VALID_ID.test(written) && onOneLine ? { state: 'valid', id: written } : { state: 'invalid', value: node.value };
}

/** IDs that differ only in case count as the same. */
export const sameId = (id: string): string => id.toLowerCase();

/** The IDs of all pages, by the form in which they are compared. A list has several when an ID is used twice. */
export function idsOf(repository: Repository): Map<string, PageId[]> {
  const found = new Map<string, PageId[]>();
  for (const page of repository.bases.flatMap((base) => base.pages)) {
    const own = readId(page, repository.settings.idKey);
    if (own.state !== 'valid') continue;
    const entry = { id: own.id, path: page.path };
    const others = found.get(sameId(own.id));
    if (others) others.push(entry);
    else found.set(sameId(own.id), [entry]);
  }
  return found;
}

/** Every page ID among the files. `check` takes the base branch's in this form. */
export function pageIds(files: Iterable<FileInput>, settings?: Settings): PageId[] {
  return [...idsOf(readRepository(files, settings)).values()].flat();
}

/** The file's text with one more line, which holds the ID. Undefined where one line can't do it. */
export function withId(file: MarkdownFile, idKey: string, id: string): string | undefined {
  const changed = insertLine(file, idKey.split('.'), id);
  const own = changed === undefined ? undefined : readId(readMarkdown(file.path, changed), idKey);
  return own?.state === 'valid' && own.id === id ? changed : undefined;
}

// No vowels, so that an ID can't spell a word, and no `l`, which looks like `1` (R-WID-6).
const LETTERS = 'bcdfghjkmnpqrstvwxz';
const LETTERS_AND_DIGITS = `${LETTERS}0123456789`;

/** A new ID that isn't in `taken`, which holds IDs in the form of `sameId`. */
export function newId(random: RandomBytes, taken: { has(id: string): boolean }): string {
  for (;;) {
    const id = pick(random, LETTERS, 1) + pick(random, LETTERS_AND_DIGITS, 9);
    if (!taken.has(id)) return id;
  }
}

function pick(random: RandomBytes, from: string, count: number): string {
  // Bytes from the uneven end of the range are thrown away, so that every character is as likely.
  const limit = 256 - (256 % from.length);
  let picked = '';
  while (picked.length < count) {
    for (const byte of random(count - picked.length)) if (byte < limit) picked += from[byte % from.length];
  }
  return picked;
}
