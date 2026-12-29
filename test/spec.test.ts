import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { check } from '../src/index.ts';

const root = new URL('..', import.meta.url).pathname;
const read = (path: string): string => readFileSync(root + path, 'utf8');
const FORMAT = 'SPEC.md';
const TOOL = 'spec/TOOL_SPEC.md';
const defined = (path: string): number[] => [...read(path).matchAll(/^- \*\*R-WID-(\d+) \(/gm)].map(([, n]) => Number(n));

test('every rule is defined once, in the format or for the tool', () => {
  const all = [...defined(FORMAT), ...defined(TOOL)].sort((a, b) => a - b);
  assert.deepEqual(all, all.map((_, i) => i + 1));
  for (const path of [FORMAT, TOOL, 'README.md']) for (const [, n] of read(path).matchAll(/R-WID-(\d+)/g)) assert.ok(all.includes(Number(n)), `${path} cites R-WID-${n}`);
});

test('code cites a rule in the page that defines it', () => {
  let cited = 0;
  for (const path of readdirSync(`${root}src`, { encoding: 'utf8', recursive: true }).filter((name) => name.endsWith('.ts'))) {
    for (const [, page, first, second] of read(`src/${path}`).matchAll(/((?:spec\/TOOL_)?SPEC\.md) R-WID-(\d+)(?: (?:to|and) R-WID-(\d+))?/g)) {
      for (const n of [first, second]) if (n !== undefined) assert.ok(defined(page!).includes(Number(n)), `src/${path}: R-WID-${n} isn't in ${page}`);
      cited++;
    }
  }
  assert.ok(cited > 15);
});

test('the links in the specifications and the README lead somewhere', () => {
  // Widger's own check, on these files as if they were a knowledge base.
  const pages = [FORMAT, TOOL, 'README.md', 'docs/releasing.md'].map((path) => ({ path, text: read(path) }));
  const linked = pages.flatMap(({ path, text }) => [...text.matchAll(/\]\(([^)#:]+)[^):]*\)/g)].map(([, target]) => new URL(target!, `file:///${path}`).pathname.slice(1)));
  const files = [...new Set(linked)].filter((path) => existsSync(root + path) && !pages.some((page) => page.path === path)).map((path) => ({ path: path.replace(/\/$/, '/x'), text: '' }));
  const { findings } = check([...pages, ...files, { path: '.widger/config.json', text: '{"bases":[{"path":"."}]}' }]);
  assert.deepEqual(findings.filter(({ rule }) => rule.startsWith('link-')), []);
  assert.ok(linked.length > 10);
});
