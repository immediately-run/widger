import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';

const root = new URL('..', import.meta.url).pathname;
const folder = mkdtempSync(join(tmpdir(), 'widger-package-'));
const installed = join(folder, 'node_modules/@immediately-run/widger');
const node = (args: string[], cwd = folder): string => execFileSync(process.execPath, args, { cwd, encoding: 'utf8' });
after(() => rmSync(folder, { recursive: true, force: true }));

// Installs the package by hand, so that a package it needs and doesn't bring is missing.
execFileSync('npm', ['run', '--silent', 'build'], { cwd: root });
execFileSync('npm', ['pack', '--silent', '--ignore-scripts', '--pack-destination', folder], { cwd: root });
mkdirSync(installed, { recursive: true });
execFileSync('tar', ['-xzf', readdirSync(folder).find((name) => name.endsWith('.tgz'))!, '-C', installed, '--strip-components=1'], { cwd: folder });

test('the package needs no other package', () => {
  assert.equal(JSON.parse(readFileSync(join(installed, 'package.json'), 'utf8')).dependencies, undefined);
  assert.match(readFileSync(join(installed, 'dist/LICENSES.md'), 'utf8'), /## @okforest\/okf .*\(Apache-2\.0\)\n\n[^]*## yaml .*\(ISC\)\n\nCopyright/);
});

test('its command works, with the skills', () => {
  const widger = join(installed, 'dist/cli/main.js');
  execFileSync('git', ['init', '-q'], { cwd: folder });
  assert.match(node([widger, '--help']), /^Usage: widger/);
  node([widger, 'init', 'kb', '--grove']);
  assert.ok(existsSync(join(folder, '.claude/skills/widger-write-page/SKILL.md')));
  assert.match(node([widger, 'check', '--strict']), /^0 errors and 0 warnings/);
});

test('its library has no private names, which immediately.run rewrites with a package that is not there', () => {
  const files = readdirSync(join(installed, 'dist')).filter((name) => name.endsWith('.js'));
  assert.ok(files.length > 1);
  for (const name of files) assert.doesNotMatch(readFileSync(join(installed, 'dist', name), 'utf8'), /\bthis\.#|#\w+ in /, name);
});

test('its library works, and so do its types', () => {
  writeFileSync(join(folder, 'package.json'), '{"type":"module"}');
  writeFileSync(join(folder, 'use.ts'), "import { check, listPages, readRepository } from '@immediately-run/widger';\nimport type { FrontmatterValue } from '@immediately-run/widger';\nconst files = [{ path: 'index.md', text: '---\\nokf_version: \"0.3\"\\n---\\n' }];\nconst value: FrontmatterValue | undefined = readRepository(files).bases[0]?.markdown[0]?.frontmatter['okf_version'];\nconsole.log(check(files).errors, listPages(files).length, value);\n");
  assert.equal(node(['use.ts']), '0 0 0.3\n');
  // Without `skipLibCheck`, so a type from a package that isn't there is an error.
  node([join(root, 'node_modules/typescript/bin/tsc'), '--noEmit', '--strict', '--module', 'nodenext', '--target', 'es2023', '--lib', 'es2023,dom', '--types', '', 'use.ts']);
});

test('a release needs the tag of its version, and a candidate goes to `next`', () => {
  const { version } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as { version: string };
  const script = join(root, 'scripts/release-tag.ts');
  assert.equal(node([script, `v${version}`]), version.includes('-') ? 'next\n' : 'latest\n');
  assert.throws(() => node([script, 'v0.0.1']), /package\.json says/);
});
