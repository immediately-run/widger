import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { run } from '../src/cli/run.ts';
import { page, ROOT_INDEX, withFrontmatter } from './helpers.ts';

const folders: string[] = [];
after(() => folders.forEach((folder) => rmSync(folder, { recursive: true, force: true })));

function folder(texts: Record<string, string>, { git = true } = {}): string {
  const root = mkdtempSync(join(tmpdir(), 'widger-'));
  folders.push(root);
  if (git) execFileSync('git', ['init', '-q', root]);
  for (const [path, text] of Object.entries(texts)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  return root;
}

test('exit code 0 without errors, and 1 with errors', () => {
  const good = run(['check'], folder({ 'index.md': `${ROOT_INDEX}[a](a.md)\n`, 'a.md': withFrontmatter('type: Note', 'x-widger-id: a') }));
  assert.deepEqual(good, { code: 0, stdout: '0 errors and 0 warnings in 1 page, in 1 knowledge base.' });
  const bad = run(['check'], folder({ 'kb/index.md': `${ROOT_INDEX}[b](b.mdx)\n`, 'kb/a.mdx': '---\ntype: A\ntype: B\n---\n', 'kb/b.mdx': withFrontmatter('type: Note', 'x-widger-id: b') }));
  assert.equal(bad.code, 1);
  assert.match(bad.stdout!, /^kb\/a\.mdx:3: error: .* \[frontmatter-invalid\]\n\n1 error and 0 warnings in 1 page, in 1 knowledge base\.\nOther OKF tools treat 1 \.mdx page as plain files\.$/);
});

test('warnings fail only with --strict', () => {
  const root = folder({ 'index.md': ROOT_INDEX, 'a.md': '# No type\n' });
  assert.equal(run(['check'], root).code, 0);
  assert.equal(run(['check', '--strict'], root).code, 1);
});

test('exit code 2 when the check could not run', () => {
  const cases: [string[], string, RegExp][] = [
    [['check'], folder({ 'index.md': ROOT_INDEX }, { git: false }), /not in a Git repository/],
    [['check'], folder({ 'README.md': '# Hello\n' }), /no knowledge base/],
    [['check'], folder({ 'index.md': ROOT_INDEX, '.widger/config.json': '{"idKey": 3, "index": "auto"}' }), /idKey.*|index/],
    [['check', '--quiet'], folder({ 'index.md': ROOT_INDEX }), /--quiet/],
    [['check', 'docs'], folder({ 'index.md': ROOT_INDEX }), /docs/],
    [['toString'], folder({ 'index.md': ROOT_INDEX }), /no command "toString"/],
    [[], folder({ 'index.md': ROOT_INDEX }), /Usage/],
  ];
  for (const [args, root, message] of cases) {
    const { code, stdout, stderr } = run(args, root);
    assert.deepEqual([code, stdout], [2, undefined], args.join(' '));
    assert.match(stderr!, message);
    assert.doesNotMatch(stderr!, /\n\s+at /, 'no stack trace');
  }
});

test('--json prints the findings as data', () => {
  const { stdout } = run(['check', '--json'], folder({ 'index.md': ROOT_INDEX, 'a.md': '# No type\n' }));
  const result = JSON.parse(stdout!);
  assert.deepEqual(Object.keys(result), ['findings', 'errors', 'warnings', 'bases']);
  assert.deepEqual({ ...result.findings[0], message: '' }, { rule: 'type-missing', severity: 'warning', path: 'a.md', line: 1, message: '' });
});

test('reads new files, and leaves out ignored, deleted and linked ones', () => {
  const root = folder({ 'kb/index.md': ROOT_INDEX, 'kb/a.md': page(), 'kb/gone.md': page(), 'kb/drafts/b.md': page(), '.gitignore': 'drafts/\n' });
  execFileSync('git', ['-C', root, 'add', '.']);
  unlinkSync(join(root, 'kb/gone.md'));
  symlinkSync('a.md', join(root, 'kb/same.md'));
  writeFileSync(join(root, 'kb/ny å.md'), page());
  const { bases } = JSON.parse(run(['check', '--json'], join(root, 'kb')).stdout!);
  assert.deepEqual(bases, [{ path: 'kb', pages: 2, mdxPages: 0 }]);
});

test('the command prints and exits as run() says', () => {
  const main = fileURLToPath(new URL('../src/cli/main.ts', import.meta.url));
  const { status, stdout, stderr } = spawnSync(process.execPath, [main, 'check'], { cwd: folder({ 'index.md': ROOT_INDEX, 'a.md': page('') }), encoding: 'utf8' });
  assert.deepEqual([status, stdout.includes('type-missing'), stderr], [0, true, '']);
  assert.equal(spawnSync(process.execPath, [main, 'nope']).status, 2);
});

const git = (root: string, ...args: string[]): string =>
  execFileSync('git', ['-C', root, '-c', 'user.name=Test', '-c', 'user.email=test@example.com', '-c', 'commit.gpgsign=false', ...args], { encoding: 'utf8' });

const NOT_LISTED = '{"rules":{"page-unlisted":"off"}}';

/** A repository with two pages on main, on a new branch. */
function branch(settings = NOT_LISTED): string {
  const root = folder({ 'index.md': ROOT_INDEX, 'a.md': withFrontmatter('type: Note', 'x-widger-id: one'), 'b.md': withFrontmatter('type: Note', 'x-widger-id: two'), '.widger/config.json': settings });
  git(root, 'checkout', '-q', '-b', 'main');
  git(root, 'add', '.');
  git(root, 'commit', '-q', '-m', 'Start');
  git(root, 'checkout', '-q', '-b', 'topic');
  return root;
}

const rulesReported = (root: string, ...args: string[]): string[] => {
  const { code, stdout, stderr } = run(['check', '--json', ...args], root);
  assert.equal(stderr, undefined);
  const rules = JSON.parse(stdout!).findings.map((finding: { rule: string; path: string }) => `${finding.rule} ${finding.path}`);
  assert.equal(code, rules.length > 0 ? 1 : 0);
  return rules;
};

test('--against fails a branch that drops an ID, and one that copies an ID', () => {
  const dropped = branch();
  assert.deepEqual(rulesReported(dropped, '--against', 'main'), []);
  unlinkSync(join(dropped, 'a.md'));
  assert.deepEqual(rulesReported(dropped), []);
  assert.deepEqual(rulesReported(dropped, '--against', 'main'), ['id-removed a.md']);

  const copied = branch();
  writeFileSync(join(copied, 'c.md'), readFileSync(join(copied, 'a.md')));
  assert.deepEqual(rulesReported(copied, '--against', 'main'), ['id-duplicate a.md', 'id-duplicate c.md']);
});

test('--against allows a move, and ignores what main did since', () => {
  const root = branch();
  mkdirSync(join(root, 'deep'));
  renameSync(join(root, 'a.md'), join(root, 'deep/a.mdx'));
  git(root, 'add', '.');
  git(root, 'commit', '-q', '-m', 'Move');
  git(root, 'checkout', '-q', 'main');
  writeFileSync(join(root, 'new.md'), withFrontmatter('type: Note', 'x-widger-id: three'));
  git(root, 'add', '.');
  git(root, 'commit', '-q', '-m', 'Add a page');
  git(root, 'checkout', '-q', 'topic');
  assert.deepEqual(rulesReported(root, '--against', 'main'), []);
});

test('--against reads main with its own settings, so changing idKey hides nothing', () => {
  const root = branch();
  writeFileSync(join(root, '.widger/config.json'), '{"idKey":"x-other","rules":{"id-missing":"off","page-unlisted":"off"}}');
  assert.deepEqual(rulesReported(root, '--against', 'main'), ['id-removed a.md', 'id-removed b.md']);
});

test('--against says what is wrong when it can not compare', () => {
  const root = branch('{"index":"auto"}');
  writeFileSync(join(root, '.widger/config.json'), '{}');
  for (const [ref, message] of [['nope', /no branch or commit "nope"/], ['--all', /--against|no branch/], ['main', /can't be used at/]] as const) {
    const { code, stderr } = run(['check', `--against=${ref}`], root);
    assert.equal(code, 2);
    assert.match(stderr!, message);
  }
});

test('--fix writes the IDs, and a second run changes nothing', () => {
  const root = folder({ 'index.md': `${ROOT_INDEX}[a](a.md) [b](b.mdx)\n`, 'a.md': page(), 'b.mdx': page() });
  const { code, stdout } = run(['check', '--fix', '--strict'], root);
  assert.equal(code, 0);
  assert.match(stdout!, /^a\.md: repaired\nb\.mdx: repaired\n0 errors and 0 warnings/);
  const text = readFileSync(join(root, 'a.md'), 'utf8');
  assert.match(text, /^---\ntype: Note\nx-widger-id: [a-z][a-z0-9]{9}\n---\n\nText\.\n$/);
  assert.deepEqual(JSON.parse(run(['check', '--fix', '--json'], root).stdout!).fixed, []);
  assert.equal(readFileSync(join(root, 'a.md'), 'utf8'), text);
});

test('--fix writes nothing when one page is not UTF-8', () => {
  const root = folder({ 'index.md': ROOT_INDEX, 'a.md': page() });
  const bytes = Buffer.concat([Buffer.from(page()), Buffer.from([0xe5, 0x0a])]);
  writeFileSync(join(root, 'b.md'), bytes);
  assert.equal(run(['check', '--fix'], root).code, 2);
  assert.equal(readFileSync(join(root, 'a.md'), 'utf8'), page());
  assert.deepEqual(readFileSync(join(root, 'b.md')), bytes);
});
