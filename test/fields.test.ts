import assert from 'node:assert/strict';
import { test } from 'node:test';
import { changeFields, EditError } from '../src/fields.ts';
import type { FieldChanges } from '../src/fields.ts';
import { readMarkdown } from '../src/repository.ts';

const PAGE = `---
# About this page
type: Note   # the kind
title: "Old: title"
tags:
  - a # first
  - 'b'

# How far it is
status: 'draft'
text: |
  one
  two
empty:
x-example:
  id: k1
  size: 3
  more: { a: 1 }
last: [1, 2]
---
Body: "stays"
`;

/** What changed, as removed and added lines. Fails if any other line did. */
function changed(changes: FieldChanges, text = PAGE): { removed: string[]; added: string[] } {
  const [before, after] = [text.split('\n'), changeFields(readMarkdown('a.md', text), changes).split('\n')];
  let head = 0;
  while (head < before.length && before[head] === after[head]) head++;
  let tail = 0;
  while (tail < Math.min(before.length, after.length) - head && before.at(-1 - tail) === after.at(-1 - tail)) tail++;
  return { removed: before.slice(head, before.length - tail), added: after.slice(head, after.length - tail) };
}

test('a value changes in place, with its quotes and comment', () => {
  assert.deepEqual(changed({ type: 'Lesson' }), { removed: ['type: Note   # the kind'], added: ['type: Lesson   # the kind'] });
  assert.deepEqual(changed({ title: 'New "one"' }), { removed: ['title: "Old: title"'], added: ['title: "New \\"one\\""'] });
  assert.deepEqual(changed({ status: "it's" }), { removed: ["status: 'draft'"], added: ["status: 'it''s'"] });
  assert.deepEqual(changed({ text: 'a\nb' }), { removed: ['text: |', '  one', '  two'], added: ['text: "a\\nb"'] });
  assert.deepEqual(changed({ empty: 'full' }), { removed: ['empty:'], added: ['empty: full'] });
  assert.deepEqual(changed({ last: [3] }), { removed: ['last: [1, 2]'], added: ['last: [3]'] });
});

test('items that stay in a list keep their lines', () => {
  assert.deepEqual(changed({ tags: ['a', 'b', 'c: d'] }), { removed: [], added: ['  - "c: d"'] });
  assert.deepEqual(changed({ tags: ['z', 'a', 'b'] }), { removed: [], added: ['  - z'] });
  assert.deepEqual(changed({ tags: ['b'] }), { removed: ['  - a # first'], added: [] });
  assert.deepEqual(changed({ tags: [] }), { removed: ['tags:', '  - a # first', "  - 'b'"], added: ['tags: []'] });
});

test('nested fields', () => {
  assert.deepEqual(changed({ 'x-example.size': 4 }), { removed: ['  size: 3'], added: ['  size: 4'] });
  assert.deepEqual(changed({ 'x-example.more.b': 'c, d' }), { removed: ['  more: { a: 1 }'], added: ['  more: { a: 1, b: "c, d" }'] });
  assert.deepEqual(changed({ 'x-example.new': true }), { removed: [], added: ['  new: true'] });
  assert.deepEqual(changed({ 'x-other.deep.er': 'x' }), { removed: [], added: ['x-other: { deep: { er: x } }'] });
});

test('new fields go last, and text stays text', () => {
  assert.deepEqual(changed({ fresh: '2026' }), { removed: [], added: ['fresh: "2026"'] });
  assert.deepEqual(changed({ fresh: { 'b, c': ['x, y', 1, null, 'l\n2'] } }), { removed: [], added: ['fresh: { "b, c": ["x, y", 1, null, "l\\n2"] }'] });
});

test('removing a field takes its lines, and leaves comments on others', () => {
  assert.deepEqual(changed({ tags: undefined }), { removed: ['tags:', '  - a # first', "  - 'b'"], added: [] });
  assert.deepEqual(changed({ text: undefined }), { removed: ['text: |', '  one', '  two'], added: [] });
  assert.deepEqual(changed({ type: undefined }), { removed: ['type: Note   # the kind'], added: [] });
  assert.deepEqual(changed({ none: undefined, 'x-example.none': undefined }), { removed: [], added: [] });
});

test('nothing changes for a value that is there already, however it is written', () => {
  assert.deepEqual(changed({ title: 'Old: title', tags: ['a', 'b'], text: 'one\ntwo\n', last: [1, 2] }), { removed: [], added: [] });
});

test('Windows line ends stay', () => {
  const text = '---\r\ntype: Note\r\ntags:\r\n  - a\r\n---\r\n';
  assert.deepEqual(changed({ tags: ['a', 'b'] }, text), { removed: [], added: ['  - b\r'] });
  assert.deepEqual(changed({ title: 'x' }, text), { removed: [], added: ['title: x\r'] });
});

test('refuses what it can not change without touching something else', () => {
  for (const [changes, text] of [
    [{ type: 'x' }, '---\ntype: &t Note\nalso: *t\n---\n'],
    [{ 'x-example.more.a': undefined }, PAGE],
    [{ 'type.of': 'x' }, PAGE],
    [{ 'a..b': 1 }, PAGE],
    [{ type: 'x' }, '---\ntype: a\ntype: b\n---\n'],
    [{ type: 'x' }, 'No frontmatter\n'],
  ] as [FieldChanges, string][]) {
    assert.throws(() => changeFields(readMarkdown('a.md', text), changes), EditError, JSON.stringify(changes));
  }
});
