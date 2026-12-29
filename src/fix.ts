// The repairs of `check --fix` (SPEC.md R-WID-19, [WID-4](../tickets/WID-4.md)).
import { isMap, isScalar } from 'yaml';
import { severityOf } from './check.ts';
import type { Change, FileInput } from './files.ts';
import { frontmatterBlock } from './frontmatter.ts';
import { idsOf, newId, readId } from './ids.ts';
import type { RandomBytes } from './ids.ts';
import { readMarkdown, readRepository } from './repository.ts';
import type { Page, Repository } from './repository.ts';
import { idMissing } from './rules/ids.ts';
import type { Settings } from './settings.ts';

export interface FixOptions {
  /** Settings to use in place of the ones in the files. */
  settings?: Settings;
  /** The source of new IDs. */
  random: RandomBytes;
}

/** The changes that repair what has one right answer. What can't be repaired stays a finding of `check`. */
export function fix(files: Iterable<FileInput>, { settings, random }: FixOptions): Change[] {
  return addIds(readRepository(files, settings), random);
}

/** Give an ID to each page without one, except where the settings turn `id-missing` off. */
function addIds(repository: Repository, random: RandomBytes): Change[] {
  const { idKey } = repository.settings;
  const taken = new Set(idsOf(repository).keys());
  const changes: Change[] = [];
  for (const base of repository.bases) {
    if (severityOf(idMissing, base.settings) === 'off') continue;
    for (const page of base.pages) {
      if (readId(page, idKey).state !== 'missing') continue;
      const id = newId(random, taken);
      const text = withId(page, idKey, id);
      if (text === undefined) continue;
      taken.add(id);
      changes.push({ path: page.path, text });
    }
  }
  return changes;
}

/** The page's text with one more line, which holds the ID. Undefined where one line can't do it. */
export function withId(page: Page, idKey: string, id: string): string | undefined {
  const { document, start } = frontmatterBlock(page);
  let map: unknown = document.contents;
  let keys = idKey.split('.');
  let nested = false;
  // Go into the maps that are there already, such as `x-example:` for `x-example.id`.
  while (keys.length > 1 && isMap(map) && map.has(keys[0])) {
    map = map.get(keys[0], true);
    keys = keys.slice(1);
    nested = true;
  }
  if (!isMap(map) || map.flow) return undefined;
  const firstKey = map.items[0]?.key;
  if (!isScalar(firstKey) || !firstKey.range) return undefined;

  const { text, bodyStart } = page;
  const firstKeyAt = start + firstKey.range[0];
  const firstLine = text.lastIndexOf('\n', firstKeyAt - 1) + 1;
  // Last in the frontmatter, or first in a map inside it.
  const place = nested ? firstLine : text.slice(0, bodyStart).trimEnd().lastIndexOf('\n') + 1;
  const indent = text.slice(firstLine, firstKeyAt);
  const [outer, ...inner] = keys;
  const value = inner.reduceRight((nestedValue, key) => `{ ${key}: ${nestedValue} }`, id);
  const lineEnd = text.slice(0, start).endsWith('\r\n') ? '\r\n' : '\n';
  const changed = `${text.slice(0, place)}${indent}${outer}: ${value}${lineEnd}${text.slice(place)}`;

  const own = readId(readMarkdown(page.path, changed), idKey);
  return own.state === 'valid' && own.id === id ? changed : undefined;
}
