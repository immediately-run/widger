import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { run } from '../src/cli/run.ts';
import { check, EditError, listPages, newPage, setFields } from '../src/index.ts';
import { folder } from './folder.ts';
import { files, page, ROOT_INDEX, withFrontmatter } from './helpers.ts';

const REPOSITORY = {
  'kb/index.md': ROOT_INDEX,
  'kb/a.md': withFrontmatter('type: Lesson', 'title: First', 'tags: [x, y]', 'x-widger-id: a1'),
  'kb/b.mdx': withFrontmatter('type: Decision', 'status: deprecated', 'tags: [y]', 'x-widger-id: b1'),
  'other/index.md': ROOT_INDEX,
  'other/c.md': page('Lesson'),
};

test('lists pages by ID, type, tag, status and knowledge base', () => {
  const paths = (filter: Parameters<typeof listPages>[1]): string[] => listPages(files(REPOSITORY), filter).map((found) => found.path);
  assert.deepEqual(paths({}), ['kb/a.md', 'kb/b.mdx', 'other/c.md']);
  assert.deepEqual(paths({ id: 'B1' }), ['kb/b.mdx']);
  assert.deepEqual(paths({ type: 'Lesson' }), ['kb/a.md', 'other/c.md']);
  assert.deepEqual(paths({ tag: 'y', status: 'stable' }), ['kb/a.md']);
  assert.deepEqual(paths({ base: './other/' }), ['other/c.md']);
  assert.throws(() => paths({ base: 'nope' }), EditError);
  assert.deepEqual(listPages(files(REPOSITORY))[0], { path: 'kb/a.md', base: 'kb', id: 'a1', type: 'Lesson', title: 'First', tags: ['x', 'y'], status: 'stable' });
});

const make = (input: Partial<Parameters<typeof newPage>[1]>, texts: Record<string, string> = REPOSITORY): string =>
  newPage(files(texts), { path: 'kb/new.md', type: 'Note', title: 'New', ...input }, { random: randomBytes }).text;

test('a new page has a valid ID, and check reports no errors on it', () => {
  for (const [path, title] of [['kb/new.md', 'A: "title" with <br> & {braces}'], ['kb/deep/er/new.mdx', '- [x](no.md) # <Tag> {x} *a*\nb']] as const) {
    const text = make({ path, title, fields: { tags: ['a', 'b'], 'x-example.owner': 'me' } });
    assert.match(text, /\nx-widger-id: [a-z][a-z0-9]{9}\n---\n\n# /);
    const { findings } = check(files({ ...REPOSITORY, [path]: text }));
    assert.deepEqual(findings.filter((finding) => finding.path === path).map((finding) => finding.rule), ['page-unlisted']);
    assert.equal(listPages(files({ ...REPOSITORY, [path]: text }), {}).find((found) => found.path === path)?.title, title);
  }
});

test('refuses a page that would not be right', () => {
  const settings = { '.widger/config.json': '{"exclude":["kb/drafts"],"types":{"Strict":"s.json"}}', 's.json': '{"required":["owner"]}' };
  for (const [input, message] of [
    [{ path: 'kb/a.md' }, /exists already/],
    [{ path: 'kb/A.md' }, /differ only in case/],
    [{ path: 'elsewhere/a.md' }, /not in a knowledge base/],
    [{ path: 'kb/a.txt' }, /has to end with/],
    [{ path: '../a.md' }, /not a path/],
    [{ path: 'kb/index.mdx' }, /reserves/],
    [{ path: 'kb/drafts/a.md' }, /would not be read/],
    [{ type: ' ' }, /needs a type/],
    [{ type: 'Strict' }, /Missing `owner`/],
    [{ fields: { 'x-widger-id': 'mine' } }, /Leave out the ID/],
    [{ fields: { superseded_by: 'no.md' } }, /There is no file kb\/no\.md/],
  ] as const) {
    assert.throws(() => make(input, { ...REPOSITORY, ...settings }), (error) => error instanceof EditError && message.test(error.message), JSON.stringify(input));
  }
  assert.match(make({ type: 'Strict', fields: { owner: 'me' } }, { ...REPOSITORY, ...settings }), /owner: me/);
});

test('set refuses to change an ID, in every way it could', () => {
  const nested = { ...REPOSITORY, '.widger/config.json': '{"idKey":"x-example.id"}', 'kb/a.md': withFrontmatter('type: Lesson', 'x-example:', '  id: a1', '  size: 1') };
  for (const [texts, changes] of [
    [REPOSITORY, { 'x-widger-id': 'a2' }],
    [REPOSITORY, { 'x-widger-id': undefined }],
    [nested, { 'x-example.id': 'a2' }],
    [nested, { 'x-example': { size: 1 } }],
    [nested, { 'x-example': undefined }],
  ] as const) {
    assert.throws(() => setFields(files(texts), 'kb/a.md', changes), /can't be set/, JSON.stringify(changes));
  }
  assert.throws(() => setFields(files(REPOSITORY), 'other/c.md', { 'x-widger-id': 'c1' }), /can't be set/);
  assert.match(setFields(files(nested), 'kb/a.md', { 'x-example.size': 2 })!.text, /id: a1\n {2}size: 2/);
});

test('set needs a page that stays a page', () => {
  assert.throws(() => setFields(files(REPOSITORY), 'kb/a.md', { type: '' }), /needs a type/);
  assert.throws(() => setFields(files(REPOSITORY), 'kb/index.md', { title: 'x' }), /not a page/);
  assert.equal(setFields(files(REPOSITORY), 'kb/a.md', { title: 'First' }), undefined);
});

test('the commands take paths from the current folder, and --dry-run writes nothing', () => {
  const root = folder({ ...REPOSITORY, '.gitignore': 'secret/\n' });
  const kb = join(root, 'kb');

  const dry = run(['new', 'x/new.md', '--type', 'Note', '--title', 'New', '--dry-run'], kb);
  assert.match(dry.stdout!, /^kb\/x\/new\.md \(new\)\n\+ ---\n\+ type: Note\n\+ title: New\n\+ x-widger-id: \w{10}\n/);
  assert.equal(existsSync(join(kb, 'x')), false);
  assert.match(run(['new', 'x/new.md', '--type', 'Note', '--title', 'New', '--field', 'tags=[a, b]', '--field', 'size=007'], kb).stdout!, /^kb\/x\/new\.md: written\. Link to it/);
  assert.match(readFileSync(join(kb, 'x/new.md'), 'utf8'), /\ntags: \[a, b\]\nsize: "007"\n/);

  const before = readFileSync(join(kb, 'a.md'), 'utf8');
  assert.equal(run(['set', 'a.md', 'title=2026', 'order=5', '--dry-run'], kb).stdout, 'kb/a.md\n@@ line 3 @@\n- title: First\n+ title: "2026"\n@@ line 6 @@\n+ order: 5');
  assert.equal(readFileSync(join(kb, 'a.md'), 'utf8'), before);
  assert.deepEqual(run(['set', 'a.md', 'status=deprecated', 'superseded_by=b.mdx', '--unset', 'tags'], kb), { code: 0, stdout: 'kb/a.md: changed' });
  assert.equal(readFileSync(join(kb, 'a.md'), 'utf8'), before.replace('tags: [x, y]\n', '').replace('a1\n', 'a1\nstatus: deprecated\nsuperseded_by: b.mdx\n'));

  const broken = run(['set', 'a.md', 'superseded_by=gone.md'], kb);
  assert.equal(broken.code, 0);
  assert.match(broken.stderr!, /^widger check now reports:\nkb\/a\.md:6: error: .*\[link-broken\]$/);

  assert.equal(run(['list', '--id', 'b1'], kb).stdout, 'kb/b.mdx  b1  Decision  (deprecated)');
  assert.equal(run(['list', '--id', 'none'], kb).code, 1);
  assert.equal(JSON.parse(run(['list', '--base', '.', '--json'], kb).stdout!).length, 3);
  for (const args of [['new', 'secret/a.md', '--type', 'Note', '--title', 'x'], ['new', '../../a.md', '--type', 'Note', '--title', 'x'], ['new', 'a.md'], ['set', 'a.md'], ['set', 'a.md', 'title'], ['set', 'a.md', 'tags=[a']]) {
    assert.equal(run(args, kb).code, 2, args.join(' '));
  }
});
