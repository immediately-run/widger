// The repairs of `check --fix` (SPEC.md R-WID-19, [WID-4](../tickets/WID-4.md), [WID-6](../tickets/WID-6.md)).
import { isMap, isScalar } from 'yaml';
import { severityOf } from './check.ts';
import { applyEdits, comparePaths, withChanges } from './files.ts';
import type { Change, Edit, FileInput } from './files.ts';
import { frontmatterBlock } from './frontmatter.ts';
import { idsOf, newId, readId } from './ids.ts';
import type { RandomBytes } from './ids.ts';
import { retarget } from './links.ts';
import { pageLinksOf, pageWithId } from './mdx.ts';
import { readMarkdown, readRepository } from './repository.ts';
import type { Page, Repository } from './repository.ts';
import { idMissing } from './rules/ids.ts';
import { pagelinkStale } from './rules/mdx.ts';
import type { Settings } from './settings.ts';

export interface FixOptions {
  /** Settings to use in place of the ones in the files. */
  settings?: Settings;
  /** The source of new IDs. */
  random: RandomBytes;
}

/** The changes that repair what has one right answer. What can't be repaired stays a finding of `check`. */
export function fix(files: Iterable<FileInput>, { settings, random }: FixOptions): Change[] {
  const input = [...files];
  const added = addIds(readRepository(input, settings), random);
  const corrected = correctPageLinks(readRepository(withChanges(input, added), settings));
  // A page can have both repairs. The second one starts from the first.
  return [...added.filter((change) => !corrected.some(({ path }) => path === change.path)), ...corrected].sort((a, b) => comparePaths(a.path, b.path));
}

/** Point each stale `PageLink` at the page with its ID, and keep its form and section. */
function correctPageLinks(repository: Repository): Change[] {
  const ids = idsOf(repository);
  const changes: Change[] = [];
  for (const base of repository.bases) {
    if (severityOf(pagelinkStale, base.settings) === 'off') continue;
    for (const file of base.markdown) {
      const edits = pageLinksOf(file, base).valid.flatMap(({ id, target, link }): Edit[] => {
        const path = pageWithId(ids, base, id);
        if (path === undefined || (target.kind === 'path' && target.path === path)) return [];
        return [{ start: link.start, end: link.end, text: retarget(link.url, file.path, base.path, path) }];
      });
      if (edits.length > 0) changes.push({ path: file.path, text: applyEdits(file.text, edits) });
    }
  }
  return changes;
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
