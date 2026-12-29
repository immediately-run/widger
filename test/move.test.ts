import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { run } from '../src/cli/run.ts';
import { afterMove, check, EditError, listPages, move, needsText, readRepository, readSettings } from '../src/index.ts';
import type { FileInput } from '../src/index.ts';
import { exists, markdownAt } from '../src/repository.ts';
import { baseOf, referencesOf } from '../src/links.ts';
import { causedByMove } from '../src/move.ts';
import { folder } from './folder.ts';
import { files, ROOT_INDEX, withFrontmatter } from './helpers.ts';

const withId = (id: string, ...more: string[]): string => withFrontmatter('type: Note', `title: ${id}`, `x-widger-id: ${id}`, ...more);

/** Every form of link, between two knowledge bases and files outside them. */
const SAMPLE: Record<string, string | null> = {
  'README.md': 'See [a](kb/a.md#one), [the folder](kb/deep/), ![p](<kb/deep/my picture.png>) and [b][b].\n\n[b]: ./kb/deep/b.mdx "B"\n',
  'src/notes.md': '[a](../kb/a.md) [root](/kb/a.md)\n',
  'kb/index.md': `${ROOT_INDEX}\n- [A](a.md)\n- [B](/deep/b.mdx)\n- [C](deep/c%20%28x%29.md)\n`,
  'kb/a.md': `${withId('a1', 'superseded_by: "deep/b.mdx#two"', 'sources:', '  - { id: s, resource: ./deep/b.mdx }', '  - resource: all queries in X')}\n## One\n\n[self](#one) [self too](a.md#one) [b](./deep/b.mdx#two) [out](../README.md) [root](/) [web](https://example.com)\n[gone](nowhere/x.md)\n`,
  'kb/deep/b.mdx': `${withId('b1')}\n## Two\n\n<PageLink id="a1">[A](../a.md#one)</PageLink> [![p](my%20picture.png)](my%20picture.png) [c](<c (x).md>)\n\n<PageLink id="c1">\n  [C](/deep/c%20%28x%29.md)\n</PageLink>\n`,
  'kb/deep/c (x).md': `${withId('c1')}\n[b](b.mdx) [other](../../other/o.mdx)\n`,
  'kb/deep/my picture.png': null,
  'other/index.md': `${ROOT_INDEX}\n[o](o.mdx)\n`,
  'other/o.mdx': `${withId('o1')}\n[a](../kb/a.md) [b](../kb/deep/b.mdx)\n`,
};

/** Every link that leads to something, by the file it is in. The paths are those from before the move. */
function linksOf(input: readonly FileInput[], before: (path: string) => string): Record<string, string[]> {
  const repository = readRepository(input);
  return Object.fromEntries(
    [...repository.files.keys()].flatMap((path) => {
      const file = markdownAt(repository, path);
      if (!file) return [];
      const targets = referencesOf(file, baseOf(repository, path)).map(({ target, url }) => (target.kind === 'path' && exists(repository, target.path) ? `${before(target.path)}#${target.section ?? ''}` : url));
      return [[before(path), targets]];
    }).sort(([a], [b]) => (a! < b! ? -1 : 1)),
  );
}

const undo = (from: string, to: string) => (path: string): string => (path === to || path.startsWith(`${to}/`) ? from + path.slice(to.length) : path);

/** Move, check that nothing else changed its meaning, and return the files. */
function moveSafely(input: readonly FileInput[], from: string, to: string, warnings: readonly string[] = []): FileInput[] {
  const edits = move(input, from, to, { random: randomBytes });
  const result = afterMove(input, edits);
  const [before, now] = [check(input), check(result)];
  const caused = causedByMove(before, now, undo(to, from));
  assert.deepEqual(caused.map((finding) => finding.rule), warnings, `${from} -> ${to} gives no new findings`);
  assert.deepEqual(edits.warnings, caused);
  assert.deepEqual(linksOf(result, undo(from, to)), linksOf(input, (path) => path), `${from} -> ${to} keeps every link`);
  return result;
}

const google = (() => {
  const root = new URL('google-bundles/', import.meta.url).pathname;
  const settings = readSettings(undefined);
  return readdirSync(root, { recursive: true, withFileTypes: true }).filter((entry) => entry.isFile()).map((entry): FileInput => {
    const path = `${entry.parentPath}/${entry.name}`.slice(root.length).replace(/^\//, '');
    return needsText(path, settings) ? { path, text: readFileSync(root + path, 'utf8') } : { path };
  });
})();

for (const [name, input] of [['the sample', files(SAMPLE)], ["Google's bundles", google]] as const) {
  test(`moving every page of ${name} to another folder and back keeps every link`, () => {
    const pages = listPages(input);
    assert.ok(pages.length > 3);
    for (const { path, base } of pages) {
      const there = `${base}/moved here/(1)/${path.slice(path.lastIndexOf('/') + 1)}`;
      const back = moveSafely(moveSafely(input, path, there), there, path);
      assert.deepEqual(back.map((file) => file.path).sort(), input.map((file) => file.path).sort());
    }
  });
}

const textAt = (input: readonly FileInput[], path: string): string => input.find((file) => file.path === path)!.text!;

test('corrects links in their own form, and changes nothing else', () => {
  const input = files(SAMPLE);
  const { moves, changes, brokenBefore } = move(input, 'kb/a.md', 'kb/new/z.md', { random: randomBytes });
  assert.deepEqual(moves, [{ from: 'kb/a.md', to: 'kb/new/z.md' }]);
  assert.deepEqual(Object.fromEntries(changes.map(({ path, text }) => [path, text])), {
    'README.md': SAMPLE['README.md']!.replace('kb/a.md#one', 'kb/new/z.md#one'),
    'src/notes.md': '[a](../kb/new/z.md) [root](/kb/new/z.md)\n',
    'kb/index.md': SAMPLE['kb/index.md']!.replace('(a.md)', '(new/z.md)'),
    'kb/new/z.md': SAMPLE['kb/a.md']!.replace('"deep/b.mdx#two"', '"../deep/b.mdx#two"').replace('resource: ./deep/b.mdx', 'resource: ../deep/b.mdx').replace('(a.md#one)', '(z.md#one)').replace('(./deep/b.mdx#two)', '(../deep/b.mdx#two)').replace('(../README.md)', '(../../README.md)'),
    'kb/deep/b.mdx': SAMPLE['kb/deep/b.mdx']!.replace('../a.md#one', '../new/z.md#one'),
    'other/o.mdx': SAMPLE['other/o.mdx']!.replace('../kb/a.md', '../kb/new/z.md'),
  });
  assert.deepEqual(brokenBefore, [{ path: 'kb/new/z.md', line: 16, url: 'nowhere/x.md' }]);
});

test('moves a folder with everything in it', () => {
  const result = moveSafely(files(SAMPLE), 'kb/deep', 'kb/x/deeper');
  assert.deepEqual(result.filter((file) => file.path.startsWith('kb/x/')).map((file) => file.path), ['kb/x/deeper/b.mdx', 'kb/x/deeper/c (x).md', 'kb/x/deeper/my picture.png']);
  assert.match(textAt(result, 'README.md'), /\[the folder\]\(kb\/x\/deeper\/\), !\[p\]\(<kb\/x\/deeper\/my%20picture\.png>\)/);
  assert.equal(textAt(result, 'kb/x/deeper/c (x).md').includes('[b](b.mdx) [other](../../../other/o.mdx)'), true);
});

test('an ID finds its page after a move, a rename and a change to .mdx', () => {
  let input: FileInput[] = files(SAMPLE);
  let path = 'kb/a.md';
  for (const next of ['kb/deep/a.md', 'kb/deep/first.md', 'kb/deep/first.mdx']) {
    input = moveSafely(input, path, next);
    path = next;
    assert.deepEqual(listPages(input, { id: 'a1' }).map((page) => page.path), [next]);
  }
});

test('a move to another knowledge base turns each PageLink across it into a plain link', () => {
  const result = moveSafely(files(SAMPLE), 'kb/deep/b.mdx', 'other/b.mdx', ['page-unlisted']);
  assert.equal(textAt(result, 'other/b.mdx'), `${withId('b1')}\n## Two\n\n[A](../kb/a.md#one) [![p](../kb/deep/my%20picture.png)](../kb/deep/my%20picture.png) [c](<../kb/deep/c%20%28x%29.md>)\n\n\n  [C](../kb/deep/c%20%28x%29.md)\n\n`);
  const target = moveSafely(files(SAMPLE), 'kb/a.md', 'other/a.md', ['page-unlisted']);
  assert.match(textAt(target, 'kb/deep/b.mdx'), /\n\[A\]\(\.\.\/\.\.\/other\/a\.md#one\) .*\n\n<PageLink id="c1">/);
});

test('--stub leaves a deprecated page with its own ID', () => {
  const input = files(SAMPLE);
  const result = afterMove(input, move(input, 'kb/deep', 'kb/new', { stub: true, random: randomBytes }));
  assert.match(textAt(result, 'kb/deep/c (x).md'), /^---\ntype: Note\ntitle: c1\nstatus: deprecated\nsuperseded_by: \.\.\/new\/c%20%28x%29\.md\nx-widger-id: [a-z]\w{9}\n---\n\nThis page is now at \[c1\]\(\.\.\/new\/c%20%28x%29\.md\)\.\n$/);
  assert.deepEqual(listPages(result, { status: 'deprecated' }).map((page) => page.path), ['kb/deep/b.mdx', 'kb/deep/c (x).md']);
  assert.deepEqual(check(result).findings.filter((finding) => finding.rule !== 'page-unlisted' && finding.path.startsWith('kb/deep')), []);
  assert.match(textAt(result, 'kb/index.md'), /\(\/new\/b\.mdx\)/);
});

test('lists the HTML links that a move breaks, and leaves them', () => {
  const input = files({ ...SAMPLE, 'kb/h.md': `${withId('h1')}\n<p>\n<a href="a.md">a</a> <img src='deep/my picture.png'></p>\n`, 'kb/m.mdx': `${withId('m1')}\n<a href="/a.md">a</a>\n` });
  const { htmlLinks, changes } = move(input, 'kb/a.md', 'kb/z.md', { random: randomBytes });
  assert.deepEqual(htmlLinks, [{ path: 'kb/h.md', line: 10, url: 'a.md' }, { path: 'kb/m.mdx', line: 9, url: '/a.md' }]);
  assert.ok(!changes.some((change) => change.path === 'kb/h.md'));
  assert.deepEqual(move(input, 'kb/h.md', 'kb/new/h.md', { random: randomBytes }).htmlLinks.map((link) => link.url), ['a.md', 'deep/my picture.png']);
});

test('refuses a move that can not be completed', () => {
  const more = {
    ...SAMPLE,
    '.widger/config.json': '{"exclude":["kb/drafts"]}',
    'kb/bad.md': `${withId('bad')}\na { b\n`,
    'kb/used.mdx': `${withId('used')}\n<Note>x</Note>\n`,
    'kb/alias.md': withId('alias', 'x-a: &a deep/b.mdx', 'superseded_by: *a'),
    'inner/index.md': ROOT_INDEX,
    'inner/kb/index.md': ROOT_INDEX,
    'inner/kb/a.md': withId('inner'),
  };
  for (const [from, to, message] of [
    ['kb/none.md', 'kb/x.md', /no file or folder/],
    ['kb/a.md', 'kb/deep/b.mdx', /exists already/],
    ['kb/a.md', 'kb/deep', /exists already/],
    ['kb/a.md', 'docs/a.md', /not in a knowledge base/],
    ['src/notes.md', 'kb/notes.md', /not in a knowledge base/],
    ['kb/a.md', 'kb/a.md', /there already/],
    ['kb/a.md', 'kb/a.md/b.md', /can't hold another/],
    ['kb/a.md', 'kb/bad.md/b.md', /can't hold another/],
    ['kb/deep', 'kb/deep/er', /into itself/],
    ['kb/a.md', '../a.md', /not a path/],
    ['kb', 'other/kb', /knowledge base of its own/],
    ['inner/kb', 'inner/x', /knowledge base of its own/],
    ['kb/index.md', 'kb/deep/index.md', /Move the folder/],
    ['kb/a.md', 'kb/a.txt', /to stay a page/],
    ['kb/a.md', 'kb/deep/index.md', /reserves the names/],
    ['kb/a.md', 'kb/drafts/a.md', /would not be read as a page/],
    ['kb/a.md', 'kb/.a.md', /would not be read as a page/],
    ['kb/a.md', 'kb/INDEX.MD', /to stay a page/],
    ['kb/a.md', 'kb/deep/B.mdx', /differ only in case/],
    ['kb/used.mdx', 'kb/used.md', /uses components/],
    ['kb/bad.md', 'kb/bad.mdx', /new errors[^]*MDX/],
    ['kb/alias.md', 'kb/new/alias.md', /superseded_by in kb\/alias\.md/],
  ] as const) {
    assert.throws(() => move(files(more), from, to, { random: randomBytes }), (error) => error instanceof EditError && message.test(error.message), `${from} -> ${to}`);
  }
});

const onDisk = (root: string): Record<string, string> =>
  Object.fromEntries(readdirSync(root, { recursive: true, withFileTypes: true }).filter((entry) => entry.isFile() && !entry.parentPath.includes('.git')).map((entry) => [join(entry.parentPath, entry.name).slice(root.length + 1), readFileSync(join(entry.parentPath, entry.name), 'utf8')]).sort(([a], [b]) => (a! < b! ? -1 : 1)));

test('the command moves on disk, or writes nothing at all', () => {
  const texts = Object.fromEntries(Object.entries(SAMPLE).map(([path, text]) => [path, text ?? 'binary']));
  const root = folder({ ...texts, '.gitignore': 'secret/\n' });
  const before = onDisk(root);
  writeFileSync(join(root, 'src/latin.md'), Buffer.concat([Buffer.from('[a](../kb/a.md) '), Buffer.from([0xe5])]));
  assert.match(run(['move', 'kb/a.md', 'kb/z.md'], root).stderr!, /src\/latin\.md .*isn't UTF-8/);
  assert.equal(run(['move', 'kb/a.md', 'kb/secret/a.md'], root).code, 2);
  writeFileSync(join(root, 'src/latin.md'), 'x\n');
  assert.deepEqual(onDisk(root), { ...before, 'src/latin.md': 'x\n' });

  const dry = run(['move', 'deep', 'new/', '--dry-run'], join(root, 'kb'));
  assert.match(dry.stdout!, /^kb\/deep\/b\.mdx -> kb\/new\/deep\/b\.mdx\n[^]*README\.md\n@@ line 1 @@\n- See/);
  assert.deepEqual(onDisk(root), { ...before, 'src/latin.md': 'x\n' });

  const done = run(['move', 'deep', 'new/'], join(root, 'kb'));
  assert.deepEqual(done, { code: 0, stdout: 'kb/deep -> kb/new/deep: moved 3 files, corrected links in 6 files' });
  assert.equal(existsSync(join(root, 'kb/deep')), false);
  assert.equal(run(['move', 'kb/new/deep', 'kb/deep'], root).code, 0);
  assert.equal(existsSync(join(root, 'kb/new')), false);
  assert.deepEqual(Object.keys(onDisk(root)), Object.keys({ ...before, 'src/latin.md': '' }).sort());
  assert.equal(run(['move', 'kb/a.md', 'kb/deep/', '--stub'], root).code, 0);
  assert.match(readFileSync(join(root, 'kb/a.md'), 'utf8'), /superseded_by: deep\/a\.md/);
});
