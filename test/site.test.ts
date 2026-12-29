// The website, and the install guide for agents ([WID-22](../tickets/WID-22.md)).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { check } from '../src/index.ts';
import { buildSite } from '../scripts/build-site.ts';

const SITE = 'https://immediately-run.github.io/widger/';
const RAW = 'https://raw.githubusercontent.com/immediately-run/widger/main/';
const file = (path: string) => new URL(`../${path}`, import.meta.url);
const read = (path: string) => readFileSync(file(path), 'utf8');
const all = (text: string, pattern: RegExp) => [...text.matchAll(pattern)].map((match) => match[1]!);

const html = read('site/index.html');
/** What the Pages workflow publishes beside the page: name on the site, and path here. */
const published = new Map(
  read('.github/workflows/cache.yml').match(/^ {6}site-files: '(.*)'$/m)![1]!.split(' ').map((path) => [path.split('/').at(-1)!, path]),
);
const pngSize = (path: string) => [16, 20].map((at) => readFileSync(file(path)).readUInt32BE(at));
const meta = (name: string) => html.match(new RegExp(`<meta (?:name|property)="${name}" content="([^"]+)"`))?.[1];

test('site/index.html is the build of site/src (run `npm run site` after an edit)', () => {
  assert.equal(html, buildSite());
  assert.ok(!html.includes('{{'));
});

test('the page loads nothing from another site, except Plausible when it is set up', () => {
  const id = JSON.parse(read('site/site.json')).analytics.plausibleScript;
  const loaded = all(html, /<((?:script|img|link)\b[^>]*\b(?:src|href)="(?:https?:)?\/\/[^"]+")/g).filter((tag) => !tag.includes('rel="canonical"'));
  assert.deepEqual(loaded, id ? [`script async src="https://plausible.io/js/${id}.js"`] : []);
  assert.ok(all(html, /url\(["']?([^)]{5})/g).every((start) => start === 'data:'));
});

test('every file that the page names on its own site is published', () => {
  const names = [...all(html, /\b(?:href|src)="(?![a-z]+:|\/\/|#)([^"]+)"/g), ...all(html, new RegExp(`"${SITE}([^"]+)"`, 'g'))];
  assert.ok(names.includes('llms.txt') && names.includes('og-image.png'), names.join(' '));
  for (const name of names) assert.ok(published.has(name), `${name} is in site-files in .github/workflows/cache.yml`);
  for (const path of published.values()) assert.ok(existsSync(file(path)), `${path} exists`);
});

test('the images have the sizes that the page gives', () => {
  for (const size of all(html, /<link rel="icon"[^>]*sizes="(\d+)x\1"/g)) assert.deepEqual(pngSize(`site/favicon-${size}.png`), [Number(size), Number(size)]);
  assert.deepEqual(pngSize('site/og-image.png'), [Number(meta('og:image:width')), Number(meta('og:image:height'))]);
  assert.equal(meta('og:url'), SITE);
  assert.equal(JSON.parse(html.match(/<script type="application\/ld\+json">([^]*?)<\/script>/)![1]!).url, SITE);
});

test('links inside the page have a target', () => {
  const ids = new Set(all(html, /\bid="([^"]+)"/g));
  assert.deepEqual(all(html, /href="#([^"]+)"/g).filter((id) => !ids.has(id)), []);
});

test('links to files in this repository lead to one', () => {
  const paths = [
    ...all(html, /href="https:\/\/github\.com\/immediately-run\/widger\/blob\/main\/([^"#]+)/g),
    ...all(html, new RegExp(`href="${RAW}([^"]+)`, 'g')),
    ...all(read('llms.txt'), new RegExp(`\\]\\(${RAW}([^)]+)\\)`, 'g')),
  ];
  assert.ok(paths.length >= 8);
  assert.deepEqual(paths.filter((path) => !existsSync(file(path))), []);
});

test('the page and docs/install.md give agents the same commands, for the Node.js that Widger needs', () => {
  const guide = read('docs/install.md');
  for (const line of all(html, /<code id="prompt2?">([^<]+)</g)) assert.ok(line.endsWith(SITE), line);
  const steps = html.slice(html.indexOf('id="agents"'));
  const commands = all(steps, /<code>(npx [^<]+)</g);
  assert.equal(commands.length, 2);
  for (const command of commands) assert.ok(guide.includes(`\`${command}\``), command);
  const node = JSON.parse(read('package.json')).engines.node.slice(2);
  for (const text of [steps, guide]) assert.ok(text.includes(`Node.js ${node} or later`));
});

test("the page's example passes check", () => {
  const shown = html.match(/<pre class="page" aria-label="([^"]+)">([^]*?)<\/pre>/)!;
  const text = shown[2]!.replace(/<span class="fname">.*?<\/span>/, '').replace(/<[^>]+>/g, '') + '\n';
  const other = (name: string) => ({ path: `docs/kb/${name}.md`, text: `---\ntype: Note\nx-widger-id: ${name.replace(/\W/g, '')}\n---\n` });
  const { findings } = check([
    { path: 'docs/kb/index.md', text: '---\nokf_version: "0.3"\n---\n\n[1](decisions/use-postgres.md) [2](decisions/use-sqlite.md) [3](lessons/retry-webhooks.md)\n' },
    { path: shown[1]!, text },
    other('decisions/use-sqlite'),
    other('lessons/retry-webhooks'),
  ]);
  assert.deepEqual(findings, []);
});
