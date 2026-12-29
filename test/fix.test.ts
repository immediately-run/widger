import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { test } from 'node:test';
import { check, fix, newId } from '../src/index.ts';
import { withChanges } from '../src/files.ts';
import { files, ROOT_INDEX } from './helpers.ts';

const NEW_ID = /^[bcdfghjkmnpqrstvwxz][bcdfghjkmnpqrstvwxz0-9]{9}$/;

/** Fix one page, and return the one line that was added. Fails if anything else changed. */
function addedLine(text: string, settings: object = {}): string | undefined {
  const input = files({ '.widger/config.json': JSON.stringify(settings), 'index.md': ROOT_INDEX, 'a.md': text });
  const changes = fix(input, { random: randomBytes });
  if (changes.length === 0) return undefined;
  assert.deepEqual(changes.map((change) => change.path), ['a.md']);
  const lines = changes[0]!.text.split(/(?<=\n)/);
  const before = text.split(/(?<=\n)/);
  const at = lines.findIndex((line, i) => line !== before[i]);
  assert.deepEqual([...lines.slice(0, at), ...lines.slice(at + 1)], before, 'every other line is the same');
  assert.deepEqual(check(withChanges(input, changes)).findings.filter((finding) => finding.rule.startsWith('id-')), []);
  return `${at + 1}: ${lines[at]!.replace(/[a-z][a-z0-9]{9}(?=( \})*\r?\n)/, 'ID')}`;
}

test('--fix adds one line and changes nothing else', () => {
  assert.equal(addedLine('---\ntype: Note\n---\n\nText.\n'), '3: x-widger-id: ID\n');
  assert.equal(addedLine('---\r\ntype: Note\r\ntags: [ a,b ]  # why\r\n---\r\nText.'), '4: x-widger-id: ID\r\n');
  assert.equal(addedLine('\uFEFF---\ntype: Note\n---'), '3: x-widger-id: ID\n');
  assert.equal(addedLine('---\n  type: Note\n  title: A\n\n---\nText with\n---\nlines.\n'), '5:   x-widger-id: ID\n');
  assert.equal(addedLine('---\ntype: Note\ndescription: |\n  Two\n  lines\n---\n'), '6: x-widger-id: ID\n');
});

test('--fix adds a nested ID where the key belongs', () => {
  const settings = { idKey: 'x-example.id' };
  assert.equal(addedLine('---\ntype: Note\nx-example:\n    # why\n    size: 1\ntitle: A\n---\n', settings), '5:     id: ID\n');
  assert.equal(addedLine('---\ntype: Note\n---\n', settings), '3: x-example: { id: ID }\n');
});

test('--fix leaves a page as it is where one new line can not do it', () => {
  assert.equal(addedLine('---\n{ type: Note }\n---\n'), undefined);
  assert.equal(addedLine('---\ntype: Note\nx-example: { size: 1 }\n---\n', { idKey: 'x-example.id' }), undefined);
  assert.equal(addedLine('---\ntype: Note\nx-example: text\n---\n', { idKey: 'x-example.id' }), undefined);
  assert.equal(addedLine('---\ntype: Note\nx-widger-id: ""\n---\n'), undefined);
  assert.equal(addedLine('---\ntype: Note\n---\n', { rules: { 'id-missing': 'off' } }), undefined);
});

test('new IDs have the form in the spec, and are never one in use', () => {
  const taken = new Set<string>();
  for (let i = 0; i < 2000; i++) {
    const id = newId(randomBytes, taken);
    assert.match(id, NEW_ID);
    taken.add(id);
  }
  assert.equal(taken.size, 2000);
  let calls = 0;
  const repeating = (count: number): Uint8Array => new Uint8Array(count).fill(calls++ < 2 ? 0 : 1);
  assert.equal(newId(repeating, new Set(['bbbbbbbbbb'])), 'cccccccccc');
});
