// Where things are in a page's frontmatter ([WID-3](../tickets/WID-3.md)).
import { isCollection, isMap, isScalar, LineCounter, parseDocument } from 'yaml';
import type { Document } from 'yaml';
import type { MarkdownFile } from './repository.ts';

export type Keys = readonly (string | number)[];

interface Block {
  document: Document;
  /** Where the YAML starts in the file, after the first `---` line. */
  start: number;
  lines: LineCounter;
}

const blocks = new WeakMap<MarkdownFile, Block>();

/** The YAML of a page, parsed once. */
export function frontmatterBlock(file: MarkdownFile): Block {
  const known = blocks.get(file);
  if (known) return known;
  const start = file.text.indexOf('\n') + 1;
  const lines = new LineCounter();
  const yaml = file.text.slice(start, file.bodyStart).replace(/---[ \t]*(\r?\n)?$/, '');
  const block = { document: parseDocument(yaml, { lineCounter: lines, keepSourceTokens: true }), start, lines };
  blocks.set(file, block);
  return block;
}

/** The line in the file where a key is written, or its nearest parent that exists. */
export function lineOfKey(file: MarkdownFile, keys: Keys): number {
  if (file.bodyStart === 0) return 1;
  const { document, lines } = frontmatterBlock(file);
  let node: unknown = document.contents;
  let line = 1;
  for (const key of keys) {
    if (!isCollection(node)) break;
    const pair = isMap(node) ? node.items.find((item) => isScalar(item.key) && item.key.value === key) : undefined;
    const target = pair ? pair.key : isMap(node) ? undefined : node.get(key, true);
    const range = (target as { range?: [number, number, number] } | undefined)?.range;
    if (!range) break;
    line = lines.linePos(range[0]).line + 1;
    node = pair ? pair.value : target;
  }
  return line;
}
