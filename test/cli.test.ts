import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { run } from '../src/cli/run.ts';
import { page, ROOT_INDEX } from './helpers.ts';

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
  const good = run(['check'], folder({ 'index.md': ROOT_INDEX, 'a.md': page() }));
  assert.deepEqual(good, { code: 0, stdout: '0 errors and 0 warnings in 1 page, in 1 knowledge base.' });
  const bad = run(['check'], folder({ 'kb/index.md': ROOT_INDEX, 'kb/a.mdx': '---\ntype: A\ntype: B\n---\n', 'kb/b.mdx': page() }));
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
