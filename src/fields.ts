// Changes single fields in a page's frontmatter (SPEC.md R-WID-22, [WID-7](../tickets/WID-7.md)).
import type { FrontmatterValue, ParsedFrontmatter } from '@immediately-run/mdx-plugins/frontmatter';
import { isMap, isScalar, isSeq, stringify } from 'yaml';
import type { Pair, Scalar, YAMLSeq } from 'yaml';
import { applyEdits } from './files.ts';
import type { Edit } from './files.ts';
import { frontmatterBlock } from './frontmatter.ts';
import { readMarkdown } from './repository.ts';
import type { MarkdownFile } from './repository.ts';

export type { FrontmatterValue };

/** An edit that was asked for can't be made. The message says why. Nothing has been changed. */
export class EditError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'EditError';
  }
}

/** Fields by name, with dots for nested ones. Undefined removes the field. */
export type FieldChanges = Readonly<Record<string, FrontmatterValue | undefined>>;

/** The file's text with some fields changed, and every other line as it was. */
export function changeFields(file: MarkdownFile, changes: FieldChanges): string {
  if (file.error) throw new EditError(`${file.path} has frontmatter that can't be read. Correct it first`);
  let current = file;
  for (const [field, value] of Object.entries(changes)) {
    const keys = field.split('.');
    if (keys.includes('')) throw new EditError(`"${field}" is not the name of a field`);
    const expected = withValue(current.frontmatter, keys, value);
    if (sameValue(expected, current.frontmatter)) continue;
    const text = value === undefined ? withoutKey(current, keys) : withKey(current, keys, value);
    const changed = readMarkdown(file.path, text ?? '');
    // Whatever the YAML looks like, the result has to be this one change and nothing else.
    if (text === undefined || changed.error || !sameValue(changed.frontmatter, expected)) {
      throw new EditError(`${field} in ${file.path} is written in a way that Widger can't change. Edit it by hand`);
    }
    current = changed;
  }
  return current.text;
}

/** The text with one more line, last in the frontmatter or first in the map that the key belongs to. */
export function insertLine(file: MarkdownFile, keys: readonly string[], value: string): string | undefined {
  const { document, start } = frontmatterBlock(file);
  let map: unknown = document.contents;
  let depth = 0;
  // Go into the maps that are there already, such as `x-example:` for `x-example.id`.
  while (depth < keys.length - 1 && isMap(map) && map.has(keys[depth])) map = map.get(keys[depth++], true);
  if (!isMap(map) || map.flow) return undefined;
  const firstKey = map.items[0]?.key;
  if (!isScalar(firstKey) || !firstKey.range) return undefined;

  const { text, bodyStart } = file;
  const firstKeyAt = start + firstKey.range[0];
  const firstLine = text.lastIndexOf('\n', firstKeyAt - 1) + 1;
  const place = depth > 0 ? firstLine : text.slice(0, bodyStart).trimEnd().lastIndexOf('\n') + 1;
  const [outer, ...inner] = keys.slice(depth);
  const nested = inner.reduceRight((nestedValue, key) => `{ ${renderKey(key)}: ${nestedValue} }`, value);
  return `${text.slice(0, place)}${text.slice(firstLine, firstKeyAt)}${renderKey(outer!)}: ${nested}${lineEnd(file)}${text.slice(place)}`;
}

/** A value on one line. */
export function renderValue(value: FrontmatterValue, quote?: 'QUOTE_DOUBLE' | 'QUOTE_SINGLE'): string {
  return renderScalar(value, quote) ?? renderCollection(value as FrontmatterValue[] | ParsedFrontmatter);
}

function renderCollection(value: FrontmatterValue[] | ParsedFrontmatter): string {
  // Inside brackets, more characters need quotes than outside.
  const inner = (item: FrontmatterValue): string =>
    typeof item === 'string' && !item.includes('\n') ? stringify([item], ONE_LINE).trimEnd().slice(1, -1) : renderValue(item);
  if (Array.isArray(value)) return `[${value.map(inner).join(', ')}]`;
  const entries = Object.entries(value).map(([key, item]) => `${inner(key)}: ${inner(item)}`);
  return entries.length === 0 ? '{}' : `{ ${entries.join(', ')} }`;
}

function renderScalar(value: FrontmatterValue, quote?: 'QUOTE_DOUBLE' | 'QUOTE_SINGLE'): string | undefined {
  if (typeof value === 'object' && value !== null) return undefined;
  // JSON's strings are YAML's too, and stay on one line.
  if (typeof value === 'string' && value.includes('\n')) return JSON.stringify(value);
  const singleQuote = quote === 'QUOTE_SINGLE';
  return stringify(value, quote && typeof value === 'string' ? { ...ONE_LINE, singleQuote, defaultStringType: quote } : ONE_LINE).trimEnd();
}

const ONE_LINE = { collectionStyle: 'flow', flowCollectionPadding: false, lineWidth: 0 } as const;

export const lineEnd = (file: MarkdownFile): string => (/^[^\n]*\r\n/.test(file.text) ? '\r\n' : '\n');

const renderKey = (key: string): string => renderValue(key);

function withKey(file: MarkdownFile, keys: readonly string[], value: FrontmatterValue): string | undefined {
  const found = findPair(file, keys);
  if (found) {
    const { pair, start } = found;
    const colon = pair.srcToken && 'sep' in pair.srcToken ? pair.srcToken.sep?.find((token) => token.type === 'map-value-ind') : undefined;
    const old = pair.value as { range?: [number, number, number]; type?: Scalar['type'] } | null;
    if (!colon || !old?.range) return undefined;
    const oldEnd = start + old.range[1];
    // A block scalar and a block list or map end with their last line's end, which has to stay.
    const blockEnd = file.text.slice(0, oldEnd).match(/\r?\n[ \t\r\n]*$/)?.[0] ?? '';
    const quote = isScalar(pair.value) && (pair.value.type === 'QUOTE_DOUBLE' || pair.value.type === 'QUOTE_SINGLE') ? pair.value.type : undefined;
    if (isSeq(pair.value) && !pair.value.flow && Array.isArray(value) && value.length > 0) return withItems(file, pair.value, start, value);
    const text = ` ${renderValue(value, quote)}`;
    return applyEdits(file.text, [{ start: start + colon.offset + 1, end: Math.max(oldEnd - blockEnd.length, start + colon.offset + 1), text }]);
  }
  return insertLine(file, keys, renderValue(value)) ?? insertInFlowMap(file, keys, value);
}

/** A list with one item on each line. The items that stay at its start and its end keep their lines. */
function withItems(file: MarkdownFile, list: YAMLSeq, start: number, items: readonly FrontmatterValue[]): string | undefined {
  const old = list.toJSON() as FrontmatterValue[];
  const most = Math.min(old.length, items.length);
  let head = 0;
  while (head < most && sameValue(old[head], items[head])) head++;
  let tail = 0;
  while (tail < most - head && sameValue(old.at(-1 - tail), items.at(-1 - tail))) tail++;

  const lineStart = (i: number): number | undefined => {
    const at = (list.items[i] as { range?: [number, number, number] } | null)?.range?.[0];
    return at === undefined ? undefined : file.text.lastIndexOf('\n', start + at - 1) + 1;
  };
  const listEnd = file.text.indexOf('\n', file.text.slice(0, start + list.range![1]).trimEnd().length) + 1;
  const [first, from, to] = [lineStart(0), head < old.length ? lineStart(head) : listEnd, tail > 0 ? lineStart(old.length - tail) : listEnd];
  if (first === undefined || from === undefined || to === undefined) return undefined;
  const indent = /^[ \t]*/.exec(file.text.slice(first))![0];
  const text = items.slice(head, items.length - tail).map((item) => `${indent}- ${renderValue(item)}${lineEnd(file)}`).join('');
  return applyEdits(file.text, [{ start: from, end: to, text }]);
}

/** For a parent that is written as `{ a: 1 }`. */
function insertInFlowMap(file: MarkdownFile, keys: readonly string[], value: FrontmatterValue): string | undefined {
  const { document, start } = frontmatterBlock(file);
  const map = keys.length === 1 ? document.contents : document.getIn(keys.slice(0, -1), true);
  if (!isMap(map) || !map.flow) return undefined;
  const last = map.items.at(-1);
  const end = ((last?.value ?? last?.key) as { range?: [number, number, number] } | undefined)?.range?.[1];
  if (end === undefined) return undefined;
  return applyEdits(file.text, [{ start: start + end, end: start + end, text: `, ${renderKey(keys.at(-1)!)}: ${renderValue(value)}` }]);
}

function withoutKey(file: MarkdownFile, keys: readonly string[]): string | undefined {
  const found = findPair(file, keys);
  if (!found || found.inFlow) return undefined;
  const { pair, start } = found;
  const key = (pair.key as Scalar).range!;
  const from = file.text.lastIndexOf('\n', start + key[0] - 1) + 1;
  const valueEnd = start + Math.max(key[1], (pair.value as Scalar | null)?.range?.[1] ?? 0);
  // Take the rest of the last line too, with its comment. Lines after it belong to the next field.
  const lastLine = file.text.slice(0, valueEnd).trimEnd().length;
  const to = file.text.indexOf('\n', lastLine) + 1;
  const edit: Edit = { start: from, end: to, text: '' };
  return applyEdits(file.text, [edit]);
}

interface Found {
  pair: Pair;
  /** Whether it is inside `{ … }`. */
  inFlow: boolean;
  /** Where the YAML starts in the file. */
  start: number;
}

function findPair(file: MarkdownFile, keys: readonly string[]): Found | undefined {
  const { document, start } = frontmatterBlock(file);
  const map = keys.length === 1 ? document.contents : document.getIn(keys.slice(0, -1), true);
  const pair = isMap(map) ? map.items.find((item) => isScalar(item.key) && item.key.value === keys.at(-1)) : undefined;
  return pair && isMap(map) ? { pair, inFlow: map.flow === true, start } : undefined;
}

function withValue(data: ParsedFrontmatter, [key, ...rest]: readonly string[], value: FrontmatterValue | undefined): ParsedFrontmatter {
  const { [key!]: old, ...others } = data;
  if (rest.length === 0) return value === undefined ? others : { ...data, [key!]: value };
  const inner = typeof old === 'object' && old !== null && !Array.isArray(old) ? old : {};
  if (value === undefined && inner !== old) return data;
  return { ...data, [key!]: withValue(inner, rest, value) };
}

/** Whether two values are the same. The order of keys doesn't matter. */
function sameValue(a: FrontmatterValue | undefined, b: FrontmatterValue | undefined): boolean {
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return Object.is(a, b);
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const [left, right] = [Object.entries(a), Object.entries(b)];
  return left.length === right.length && left.every(([key, value]) => Object.hasOwn(b, key) && sameValue(value, (b as ParsedFrontmatter)[key]));
}
