import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readRepository, SettingsError } from '../src/index.ts';
import { files, page, ROOT_INDEX } from './helpers.ts';

const basePaths = (texts: Record<string, string | null>): string[] => readRepository(files(texts)).bases.map((base) => base.path);
const config = (settings: object): Record<string, string> => ({ '.widger/config.json': JSON.stringify(settings) });

test('finds every folder whose index.md has okf_version', () => {
  const texts = {
    'README.md': '# Not a knowledge base\n',
    'docs/index.md': '# An index without okf_version\n',
    'docs/knowledge/index.md': ROOT_INDEX,
    'docs/knowledge/a.md': page(),
    'support/knowledge/index.md': ROOT_INDEX,
    'support/knowledge/b.md': page(),
    'support/other/index.mdx': ROOT_INDEX,
    '.cache/knowledge/index.md': ROOT_INDEX,
  };
  const { bases } = readRepository(files(texts));
  assert.deepEqual(bases.map((base) => [base.path, base.pages.map((p) => p.path)]), [
    ['docs/knowledge', ['docs/knowledge/a.md']],
    ['support/knowledge', ['support/knowledge/b.md']],
  ]);
});

test('takes an okf_version without quotes, and Windows line ends', () => {
  assert.deepEqual(basePaths({ 'a/index.md': '---\r\nokf_version: 0.3\r\n---\r\n' }), ['a']);
});

test('finds none in a repository without one', () => {
  assert.deepEqual(basePaths({ 'README.md': '# Hello\n', 'notes/a.md': page() }), []);
});

test('gives the files of an inner knowledge base to it alone', () => {
  const { bases } = readRepository(files({
    'index.md': ROOT_INDEX,
    'a.md': page(),
    'examples/readme.md': '# Examples\n',
    'examples/demo/index.md': ROOT_INDEX,
    'examples/demo/b.md': page(),
    'examples/demo/picture.png': null,
    'examples/demo-notes/c.md': page(),
  }));
  assert.deepEqual(bases.map((base) => [base.path, base.files]), [
    ['', ['a.md', 'examples/demo-notes/c.md', 'examples/readme.md', 'index.md']],
    ['examples/demo', ['examples/demo/b.md', 'examples/demo/index.md', 'examples/demo/picture.png']],
  ]);
});

test('with bases in the settings, takes exactly those folders', () => {
  const texts = {
    'docs/a.md': page(),
    'docs/inner/index.md': ROOT_INDEX,
    'docs/inner/b.md': page(),
    'other/index.md': ROOT_INDEX,
    'wiki/c.md': page(),
  };
  const { bases } = readRepository(files({ ...config({ bases: [{ path: './wiki/' }, { path: 'docs' }] }), ...texts }));
  assert.deepEqual(bases.map((base) => [base.path, base.pages.map((p) => p.path)]), [
    ['docs', ['docs/a.md', 'docs/inner/b.md']],
    ['wiki', ['wiki/c.md']],
  ]);
});

test('"." in bases is the whole repository', () => {
  const { bases } = readRepository(files({ ...config({ bases: [{ path: '.' }] }), 'a.md': page() }));
  assert.deepEqual(bases.map((base) => [base.path, base.files]), [['', ['a.md']]]);
});

test('refuses a folder in bases that has no files', () => {
  assert.throws(() => readRepository(files(config({ bases: [{ path: 'docs/knwoledge' }] }))), SettingsError);
});

test('reads .md and .mdx pages by the same rules', () => {
  const [base] = readRepository(files({
    'index.md': ROOT_INDEX,
    'plain.md': page('Lesson'),
    'rich.mdx': page('Lesson'),
    'number.md': '---\ntype: 3\n---\n',
    'blank.mdx': '---\ntype: " "\n---\n',
    'none.md': '# No frontmatter\n',
    'data.json': '{}',
  })).bases;
  assert.deepEqual(base!.pages.map((p) => [p.path, p.format, p.type]), [
    ['plain.md', 'md', 'Lesson'],
    ['rich.mdx', 'mdx', 'Lesson'],
  ]);
  assert.deepEqual(base!.markdown.filter((file) => file.kind === 'other').map((file) => file.path), ['blank.mdx', 'none.md', 'number.md']);
  assert.ok(base!.files.includes('data.json'));
});

test('index and log are never pages, in either extension', () => {
  const [base] = readRepository(files({
    'index.md': '---\nokf_version: "0.3"\ntype: Note\n---\n',
    'index.mdx': page(),
    'log.md': page(),
    'deep/log.mdx': page(),
    'deep/index.md': '# Deep\n',
    'deep/catalog.md': page(),
  })).bases;
  assert.deepEqual(base!.pages.map((p) => p.path), ['deep/catalog.md']);
  assert.deepEqual(base!.markdown.filter((file) => file.kind !== 'page').map((file) => [file.path, file.kind]), [
    ['deep/index.md', 'index'],
    ['deep/log.mdx', 'log'],
    ['index.md', 'index'],
    ['index.mdx', 'index'],
    ['log.md', 'log'],
  ]);
});

test('keeps a file whose frontmatter is broken, and says where', () => {
  const [base] = readRepository(files({ 'index.md': ROOT_INDEX, 'a.md': '---\ntype: Note\ntype: Lesson\n---\n' })).bases;
  const broken = base!.markdown.find((file) => file.path === 'a.md');
  assert.equal(broken?.kind, 'other');
  assert.equal(broken?.error?.code, 'DUPLICATE_KEY');
  assert.equal(broken?.error?.line, 3);
});

test('leaves out names that start with a dot', () => {
  const [base] = readRepository(files({ 'kb/index.md': ROOT_INDEX, 'kb/.drafts/a.md': page(), 'kb/.b.md': page() })).bases;
  assert.deepEqual(base!.files, ['kb/index.md']);
});

test('exclude leaves out files, folders and whole knowledge bases', () => {
  const texts = {
    'kb/index.md': ROOT_INDEX,
    'kb/a.md': page(),
    'kb/drafts/b.md': page(),
    'kb/drafts/deep/c.md': page(),
    'kb/notes/x.tmp.md': page(),
    'test/fixtures/kb/index.md': ROOT_INDEX,
  };
  const { bases, files: all } = readRepository(files({ ...config({ exclude: ['kb/drafts/', '**/*.tmp.md', 'test'] }), ...texts }));
  assert.deepEqual(bases.map((base) => [base.path, base.files]), [['kb', ['kb/a.md', 'kb/index.md']]]);
  assert.ok(all.has('kb/drafts/b.md'), 'links may still lead to a file that is left out');
});

test("a knowledge base's own exclude replaces the repository's", () => {
  const texts = { 'a/x.md': page(), 'a/y.md': page(), 'b/x.md': page(), 'b/y.md': page() };
  const { bases } = readRepository(files({ ...config({ exclude: ['**/x.md'], bases: [{ path: 'a' }, { path: 'b', exclude: ['b/y.md'] }] }), ...texts }));
  assert.deepEqual(bases.map((base) => base.files), [['a/y.md'], ['b/x.md']]);
});

test('needs the text of a Markdown file, and clean paths', () => {
  assert.throws(() => readRepository(files({ 'index.md': ROOT_INDEX, 'a.md': null })), /"a\.md" was passed in without its text/);
  assert.throws(() => readRepository(files({ './index.md': ROOT_INDEX })), /not a path from the repository root/);
  assert.throws(() => readRepository([{ path: 'a.png' }, { path: 'a.png' }]), /in the files twice/);
});
