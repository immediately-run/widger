import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { run } from '../src/cli/run.ts';
import { afterMove, check, generateIndexes, move, newPage, readRepository, readSettings } from '../src/index.ts';
import type { FileInput } from '../src/index.ts';
import { folder, google } from './folder.ts';
import { files, withFrontmatter } from './helpers.ts';

const ROOT_INDEX = '---\nokf_version: "0.3"\n---\n';
const GENERATED = { '.widger/config.json': '{"index":"generated"}' };
const note = (id: string, ...more: string[]): string => withFrontmatter('type: Note', `x-widger-id: ${id}`, ...more);

/** The index files after a run, which has to leave nothing for a second run. */
function indexesOf(input: readonly FileInput[]): Record<string, string> {
  const { changes, removed } = generateIndexes(input);
  const result = new Map(input.filter((file) => !removed.includes(file.path)).map((file) => [file.path, file]));
  for (const change of changes) result.set(change.path, change);
  const now = [...result.values()];
  assert.deepEqual(generateIndexes(now), { changes: [], removed: [] });
  assert.deepEqual(check(now).findings.filter((finding) => /^(index-stale|page-unlisted|link-broken)$/.test(finding.rule)), []);
  return Object.fromEntries(now.filter((file) => file.path.endsWith('index.md')).map((file) => [file.path, file.text!]));
}

test('one index per folder, in the order of the titles', () => {
  const root = '---\n# Ours\nokf_version: "0.3"   # quoted\ntitle: \'Kept\'\nx-more: {a: 1}\n---\nOld text\n';
  assert.deepEqual(
    indexesOf(files({
      ...GENERATED,
      'kb/index.md': root,
      'kb/z.md': note('z1', 'title: apple [red] *new*', 'description: >', '  Two', '  lines <b>'),
      'kb/b (1).mdx': note('b1', 'title: Banana', 'status: draft'),
      'kb/old.md': note('o1', 'title: Banana', 'status: deprecated', 'superseded_by: b%20%281%29.mdx', 'description: Old.'),
      'kb/c.md': withFrontmatter('type: Lesson', 'x-widger-id: c1'),
      'kb/x/y/d.md': note('d1'),
      'kb/x/picture.png': '',
      'kb/none/index.md': '# Nothing\n',
      'kb/scripts/index.md': '# Script\n\n* [run](run.sh)\n',
      'kb/scripts/run.sh': '',
    })),
    {
      'kb/index.md': `${root.replace('Old text\n', '')}
# Lesson

* [c](c.md)

# Note

* [apple \\[red\\] \\*new\\*](z.md) - Two lines \\<b\\>
* [Banana](b%20%281%29.mdx) - (draft)
* [Banana](old.md) - (deprecated) Old.

# Subdirectories

* [scripts](scripts/index.md)
* [x](x/index.md)
`,
      'kb/scripts/index.md': '# Script\n\n* [run](run.sh)\n',
      'kb/x/index.md': '# Subdirectories\n\n* [y](y/index.md)\n',
      'kb/x/y/index.md': '# Note\n\n* [d](d.md)\n',
    },
  );
});

test('text that somebody wrote after a folder is kept, also when the folder moves', () => {
  const input = files({
    ...GENERATED,
    'index.md': `${ROOT_INDEX}\n- [Rules](rules/): what *we* agreed,\n  and [why](a.md)\n* [plans](plans/index.md)\n`,
    'a.md': note('a1'),
    'rules/r.md': note('r1'),
    'plans/p.md': note('p1'),
    'plans/index.md': '---\ndescription: What comes [next]\n---\n',
  });
  const entry = '* [rules](rules/index.md) - what *we* agreed, and [why](a.md)\n';
  const before = indexesOf(input);
  assert.ok(before['index.md']!.endsWith(`* [plans](plans/index.md) - What comes \\[next\\]\n${entry}`));

  const current = files({ ...Object.fromEntries(input.map((file) => [file.path, file.text!])), ...before });
  const result = move(current, 'rules', 'plans/rules', { random: randomBytes });
  assert.ok(result.findings.some((finding) => finding.rule === 'index-stale'));
  assert.match(indexesOf(afterMove(current, result))['plans/index.md']!, /\* \[rules\]\(rules\/index\.md\) - what \*we\* agreed, and \[why\]\(\.\.\/a\.md\)\n/);
});

test('writes only in knowledge bases set to generated', () => {
  const input = files({
    '.widger/config.json': '{"bases":[{"path":"a"},{"path":"b","index":"generated","exclude":["b/x/index.md"]}]}',
    'a/index.md': ROOT_INDEX,
    'a/one.md': note('a1'),
    'a/deep/two.md': note('a2'),
    'a/empty/index.md': '# Mine\n',
    'b/one.md': note('b1'),
    'b/x/two.md': note('b2'),
    'b/x/index.md': 'excluded',
  });
  const { changes, removed } = generateIndexes([...input, { path: 'b/y/index.md', text: null }, { path: 'b/y/three.md', text: note('b3') }]);
  assert.deepEqual([changes.map((change) => change.path), removed], [['b/index.md'], []]);
  assert.match(changes[0]!.text, /^---\nokf_version: "0\.3"\n---\n\n# Note\n/);
  assert.deepEqual(generateIndexes(files({ 'index.md': ROOT_INDEX, 'a.md': note('a1') })), { changes: [], removed: [] });
});

test('keeps Windows line ends', () => {
  const { changes } = generateIndexes(files({ ...GENERATED, 'index.md': ROOT_INDEX.replace(/\n/g, '\r\n'), 'a.md': note('a1') }));
  assert.equal(changes[0]!.text, `${ROOT_INDEX}\n# Note\n\n* [a](a.md)\n`.replace(/\n/g, '\r\n'));
});

test("generates Google's bundles again, with their descriptions of folders", () => {
  const settings = readSettings('{"index":"generated"}');
  const input = google();
  const { changes, removed } = generateIndexes(input, settings);
  assert.deepEqual(removed, []);
  const after = new Map([...input, ...changes].map((file) => [file.path, file]));
  const descriptions = (list: Iterable<FileInput>): string[] =>
    [...list].filter((file) => file.path.endsWith('/index.md')).flatMap((file) => [...file.text!.matchAll(/^\* \[.*\]\(\S+\/index\.md\) - (.*)$/gm)].map((match) => match[1]!)).sort();
  assert.deepEqual(descriptions(after.values()), descriptions(input));
  assert.ok(descriptions(input).length > 10);
  assert.deepEqual(check(after.values(), { settings }).findings.filter((finding) => /^(index-stale|page-unlisted|link-broken)$/.test(finding.rule)), []);
  for (const base of readRepository(input).bases) {
    const [was, is] = [input, [...after.values()]].map((list) => list.find((file) => file.path === `${base.path}/index.md`)!.text!.split('\n---\n')[0]);
    assert.equal(is, was);
  }
});

test('the command writes and deletes, and new and move work before it runs again', () => {
  const root = folder({ ...GENERATED, 'index.md': ROOT_INDEX, 'a.md': note('a1'), 'x/b.md': note('b1') });
  assert.equal(run(['check'], root).code, 1);
  assert.match(run(['index', '--dry-run'], root).stdout!, /^index\.md\n@@ line 4 @@\n\+ \n\+ # Note\n[^]*x\/index\.md \(new\)\n\+ # Note/);
  assert.equal(readFileSync(join(root, 'index.md'), 'utf8'), ROOT_INDEX);
  assert.equal(run(['index'], root).stdout, 'index.md: written\nx/index.md: written');
  assert.equal(run(['check', '--strict'], root).code, 0);
  assert.equal(run(['index'], root).stdout, 'Every index is up to date');

  assert.match(run(['new', 'c.md', '--type', 'Note', '--title', 'C'], root).stdout!, /Run widger index/);
  const moved = run(['move', 'x/b.md', 'b.md'], root);
  assert.equal(moved.code, 0);
  assert.match(moved.stderr!, /^widger check now reports:\nx\/index\.md: error: Run widger index/);
  assert.match(run(['index'], root).stdout!, /^index\.md: written\nx\/index\.md: deleted/);
  assert.equal(existsSync(join(root, 'x')), false);
  assert.equal(run(['check', '--strict'], root).code, 0);

  const manual = folder({ 'index.md': ROOT_INDEX, 'a.md': note('a1') });
  assert.match(run(['index'], manual).stderr!, /"index": "generated"/);
  assert.throws(() => newPage(files({ 'index.md': ROOT_INDEX }), { path: 'index.md', type: 'x', title: 'x' }, { random: randomBytes }));
});
