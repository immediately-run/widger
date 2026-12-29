// Runs examples/check-app on immediately.run and compares its findings with those of the command
// ([WID-12](../../tickets/WID-12.md)). It serves the app from a temporary folder with immediately.run's
// own command, so it needs `immediately.run` (@immediately-run/cli) on the PATH.
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { cpSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { run } from '../../src/cli/run.ts';
import { commit, waitForText, withPage } from './browser.ts';

const root = new URL('../..', import.meta.url).pathname;
const folder = mkdtempSync(join(tmpdir(), 'widger-check-app-'));
const git = (...args: string[]): string => execFileSync('git', args, { cwd: folder, encoding: 'utf8' });

cpSync(`${root}examples/check-app`, folder, { recursive: true });
// The package as it would be installed, built from that commit.
execFileSync('git', ['diff', '--quiet', commit, '--', 'src', 'scripts', 'package.json', 'package-lock.json'], { cwd: root, stdio: 'inherit' });
execFileSync('npm', ['run', '--silent', 'build'], { cwd: root, stdio: 'inherit' });
for (const name of ['package.json', 'dist']) cpSync(`${root}${name}`, join(folder, 'node_modules/@immediately-run/widger', name), { recursive: true });
cpSync(`${root}test/google-bundles/acme_retail`, join(folder, 'acme'), { recursive: true });
cpSync(`${root}examples/gardening`, join(folder, 'gardening'), { recursive: true });
// Something for most kinds of rules to find.
cpSync(join(folder, 'gardening/widger.mdx'), join(folder, 'gardening/copy.mdx'));
writeFileSync(join(folder, 'gardening/broken.md'), '---\ntype: Note\ntype: Lesson\n---\n');
writeFileSync(join(folder, 'gardening/wrong.mdx'), '---\ntype: Note\nx-widger-id: "n o"\nsuperseded_by: gone.md\n---\n\n{1 + 1} [x](widger.mdx#none) <PageLink id="nobody">[y](widger.mdx)</PageLink>\n');
git('init', '-q');
git('add', '-A');
git('-c', 'user.name=test', '-c', 'user.email=test@example.com', 'commit', '-qm', 'test');

const server = spawn('immediately.run', ['dev', '--json', '--port', '7731'], { cwd: folder, stdio: ['ignore', 'pipe', 'inherit'] });
try {
  const url = await new Promise<string>((found, failed) => {
    let output = '';
    server.on('error', failed);
    server.on('exit', () => failed(new Error(`immediately.run dev stopped: ${output}`)));
    server.stdout.on('data', (data) => {
      output += data;
      if (output.includes('\n')) found(JSON.parse(output.split('\n')[0]!).url);
    });
  });
  await withPage(async (page) => {
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    const expected = JSON.parse(run(['check', '--json'], folder).stdout!);
    const app = await waitForText(page, `${expected.errors} errors and ${expected.warnings} warnings`, 'As JSON');
    const shown = await app.evaluate(() => (globalThis as unknown as { document: { querySelector(selector: string): { textContent: string } } }).document.querySelector('#result').textContent);
    assert.ok(expected.findings.length > 15);
    assert.deepEqual(JSON.parse(shown), expected);
    console.log(`The app lists the same ${expected.findings.length} findings as the command, with Widger at ${commit}`);
  });
} finally {
  server.kill();
  rmSync(folder, { recursive: true, force: true });
}
