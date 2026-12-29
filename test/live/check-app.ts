// Runs examples/check-app on immediately.run and compares its findings, and the files after a move, with those of
// the command ([WID-12](../../tickets/WID-12.md), [WID-18](../../tickets/WID-18.md)). Both use the version of Widger
// on npm that the app names, or with the argument `build` the one built from this checkout, to try it before a release. The app is served from a temporary folder by immediately.run's own
// command, so this needs `immediately.run` (@immediately-run/cli) on the PATH.
import assert from 'node:assert/strict';
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import type { CheckResult, FileInput } from '../../src/index.ts';
import { waitForText, withPage } from './browser.ts';
import type { Frame } from './browser.ts';

const root = new URL('../..', import.meta.url).pathname;
const folder = mkdtempSync(join(tmpdir(), 'widger-check-app-'));
const git = (...args: string[]): string => execFileSync('git', args, { cwd: folder, encoding: 'utf8' });
const { '@immediately-run/widger': version } = JSON.parse(readFileSync(`${root}examples/check-app/package.json`, 'utf8')).dependencies;
const local = process.argv[2] === 'build';
const command = local ? [process.execPath, `${root}dist/cli/main.js`] : ['npx', '--yes', `@immediately-run/widger@${version}`];
const widger = (cwd: string, ...args: string[]): string => {
  const { status, stdout, stderr } = spawnSync(command[0]!, [...command.slice(1), ...args], { cwd, encoding: 'utf8' });
  assert.ok(status === 0 || (status === 1 && args[0] === 'check'), stderr);
  return stdout;
};
const checked = (cwd: string): CheckResult => JSON.parse(widger(cwd, 'check', '--json'));
/** What an element of the app holds as JSON. */
const shown = async (app: Frame, id: 'result' | 'files') => JSON.parse(await app.locator(`#${id}`).evaluate((element) => element.textContent));
const FROM = 'gardening/lessons/move-with-soil.md';
const TO = 'gardening/advice/soil.md';

cpSync(`${root}examples/check-app`, folder, { recursive: true });
if (local) {
  // immediately.run looks for packages only on npm, so the copy of the app imports the built files from beside its source.
  execFileSync('npm', ['run', '--silent', 'build'], { cwd: root, stdio: 'inherit' });
  cpSync(`${root}dist`, join(folder, 'src/widger'), { recursive: true, filter: (path) => !/\.(ts|md)$|cli$/.test(path) });
  for (const name of readdirSync(join(folder, 'src'), { withFileTypes: true }).filter((entry) => entry.isFile()).map((entry) => join(folder, 'src', entry.name))) {
    writeFileSync(name, readFileSync(name, 'utf8').replaceAll("'@immediately-run/widger'", "'./widger/index.js'"));
  }
  const manifest = JSON.parse(readFileSync(join(folder, 'package.json'), 'utf8'));
  delete manifest.dependencies['@immediately-run/widger'];
  writeFileSync(join(folder, 'package.json'), JSON.stringify(manifest));
}
cpSync(`${root}test/google-bundles/acme_retail`, join(folder, 'acme'), { recursive: true });
cpSync(`${root}examples/gardening`, join(folder, 'gardening'), { recursive: true });
// Something for most kinds of rules to find.
cpSync(join(folder, 'gardening/widger.mdx'), join(folder, 'gardening/copy.mdx'));
writeFileSync(join(folder, 'gardening/broken.md'), '---\ntype: Note\ntype: Lesson\n---\n');
writeFileSync(join(folder, 'gardening/wrong.mdx'), '---\ntype: Note\nx-widger-id: "n o"\nsuperseded_by: gone.md\n---\n\n{1 + 1} [x](widger.mdx#none) <PageLink id="nobody">[y](widger.mdx)</PageLink>\n');
git('init', '-q');
git('add', '-A');
git('-c', 'user.name=test', '-c', 'user.email=test@example.com', 'commit', '-qm', 'test');

const server = spawn('immediately.run', ['dev', '--json', '--port', local ? '7732' : '7731'], { cwd: folder, stdio: ['ignore', 'pipe', 'inherit'] });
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
  const before = checked(folder);
  assert.ok(before.findings.length > 15);
  await withPage(async (page) => {
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    const app = await waitForText(page, `${before.errors} errors and ${before.warnings} warnings`, 'The findings as JSON');
    assert.deepEqual(await shown(app, 'result'), before);
    console.log(`The app lists the same ${before.findings.length} findings as the command, with Widger ${local ? 'from this checkout' : version}`);

    await app.locator('[name=from]').fill(FROM);
    await app.locator('[name=to]').fill(TO);
    await app.locator('button').click();
    await waitForText(page, `Moved ${FROM} to ${TO}`);
    const files: FileInput[] = await shown(app, 'files');

    // The files that the app wrote, on disk. A file without text only has to exist.
    const written = join(folder, '.git/written');
    for (const { path, text } of files) {
      mkdirSync(dirname(join(written, path)), { recursive: true });
      writeFileSync(join(written, path), text ?? '');
    }
    execFileSync('git', ['init', '-q'], { cwd: written });
    const known = new Set(before.findings.map(({ rule, path, message }) => `${rule} ${path} ${message}`));
    assert.deepEqual(checked(written).findings.filter(({ rule, path, message }) => !known.has(`${rule} ${path} ${message}`)), []);

    widger(folder, 'move', FROM, TO);
    git('add', '-A');
    assert.deepEqual(files.map(({ path }) => path).sort(), git('ls-files').trim().split('\n').sort());
    const texts = files.filter(({ text }) => text !== undefined);
    assert.deepEqual(texts, texts.map(({ path }) => ({ path, text: readFileSync(join(folder, path), 'utf8') })));
    assert.notEqual(git('diff', '--cached', '--name-only', '--', 'gardening/index.md'), '');
    console.log(`After a move in the app, ${files.length} files are the same as after the command, and check finds nothing new`);
  });
} finally {
  server.kill();
  rmSync(folder, { recursive: true, force: true });
}
