import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { check, fix, SettingsError } from '../src/index.ts';
import { withChanges } from '../src/files.ts';
import { retarget } from '../src/links.ts';
import { files, ROOT_INDEX, withFrontmatter } from './helpers.ts';

const manifest = readFileSync(new URL('fixtures/grove-viewer.manifest.json', import.meta.url), 'utf8');
const errorsOf = (texts: Record<string, string | null>): string[] => check(files(texts)).findings.filter((finding) => finding.severity === 'error').map((finding) => `${finding.rule}: ${finding.message}`);

test("Grove's own viewer.manifest.json is a component description file", () => {
  const texts = (body: string): Record<string, string> => ({ 'index.md': ROOT_INDEX, '.widger/config.json': '{"components":["viewer.manifest.json"]}', 'viewer.manifest.json': manifest, 'a.mdx': `---\ntype: Note\n---\n\n${body}\n` });
  assert.deepEqual(errorsOf(texts('<Callout kind="note" title="Hi">Text</Callout>\n\n<DocList tag="x" limit="5" paginate="infinite" />\n\n<TagList tags="a" />')), []);
  assert.equal(errorsOf(texts('<Calout />\n\n<DocList limit="many" />')).length, 2);
});

test('changing a pin fails until the description for the new commit is there', () => {
  const [before, after] = ['a'.repeat(40), 'b'.repeat(40)];
  const copy = (commit: string): Record<string, string> => ({ [`.widger/libraries/parts@${commit}.json`]: '{"components":{}}' });
  const pinned = (commit: string): Record<string, string> => ({ 'kb/index.md': ROOT_INDEX, 'kb/immediately.run.json': JSON.stringify({ libraries: { parts: `github:example/wiki-parts#${commit}` } }) });
  assert.deepEqual(errorsOf({ ...pinned(before), ...copy(before) }), []);
  assert.deepEqual(errorsOf({ ...pinned(after), ...copy(before) }), [
    `library-undescribed: Download the description of the library "parts" for the commit it is pinned to: mkdir -p .widger/libraries && curl -fsSL -o .widger/libraries/parts@${after}.json https://raw.githubusercontent.com/example/wiki-parts/${after}/component-library.json`,
  ]);
  assert.deepEqual(errorsOf({ ...pinned(after), ...copy(before), ...copy(after) }), []);
});

test('refuses a component description file that can not be used', () => {
  for (const [text, message] of [[undefined, /doesn't exist/], ['[]', /isn't a JSON object/], ['{}', /no "components"/], ['{"components":{"A":{"props":{"b":1}}}}', /describes "A"/]] as const) {
    assert.throws(() => errorsOf({ 'index.md': ROOT_INDEX, '.widger/config.json': '{"components":["c.json"]}', ...(text === undefined ? {} : { 'c.json': text }) }), (error) => error instanceof SettingsError && message.test(error.message));
  }
});

test('--fix repairs every PageLink after a move without the tool, and keeps each section', () => {
  const target = withFrontmatter('type: Note', 'x-widger-id: b1');
  const moved = {
    'kb/index.md': ROOT_INDEX,
    'kb/new place/b (1).mdx': target,
    'kb/a.mdx': '---\ntype: Note\n---\n<PageLink id="b1">[B](b.md#text)</PageLink> and <PageLink id="b1">[B](/b.md?x=1 "Title")</PageLink>\n\n<PageLink id="b1">\n[B](<./b.md>)\n</PageLink>\n\n[plain](b.md)\n',
    'kb/new place/c.mdx': '---\r\ntype: Note\r\nx-widger-id: c1\r\n---\r\n<PageLink id="b1">[B](old/b.md#a_b)</PageLink>\r\n',
    'kb/right.mdx': `${target.replace('b1', 'd1')}<PageLink id="d1">[me](right.mdx)</PageLink>\n`,
  };
  const input = files(moved);
  const changes = fix(input, { random: randomBytes });
  assert.deepEqual(changes.map((change) => change.path), ['kb/a.mdx', 'kb/new place/c.mdx']);
  assert.equal(
    changes[0]!.text.replace(/x-widger-id: \w+\n/, ''),
    '---\ntype: Note\n---\n<PageLink id="b1">[B](new%20place/b%20%281%29.mdx#text)</PageLink> and <PageLink id="b1">[B](/new%20place/b%20%281%29.mdx?x=1 "Title")</PageLink>\n\n<PageLink id="b1">\n[B](<./new%20place/b%20%281%29.mdx>)\n</PageLink>\n\n[plain](b.md)\n',
  );
  assert.equal(changes[1]!.text, moved['kb/new place/c.mdx'].replace('old/b.md', 'b%20%281%29.mdx'));
  const after = check(withChanges(input, changes)).findings;
  assert.deepEqual(after.filter((finding) => finding.rule.startsWith('pagelink')), []);
  assert.deepEqual(fix(withChanges(input, changes), { random: randomBytes }), []);
});

test('a corrected link keeps its form', () => {
  const cases: [url: string, from: string, root: string, to: string, expected: string][] = [
    ['b.md', 'kb/a.md', 'kb', 'kb/c/b.md', 'c/b.md'],
    ['./b.md#x', 'kb/a.md', 'kb', 'kb/c.md', './c.md#x'],
    ['./b.md', 'kb/a.md', 'kb', 'c.md', '../c.md'],
    ['../b.md', 'kb/x/y/a.md', 'kb', 'kb/x/b.md', '../b.md'],
    ['/b.md', 'kb/x/a.md', 'kb', 'kb/c/b.md', '/c/b.md'],
    ['/b.md', 'kb/x/a.md', 'kb', 'other/b.md', '../../other/b.md'],
    ['/b.md', 'x/a.md', '', 'c/b.md', '/c/b.md'],
    ['deep/', 'a.md', '', 'other/deep', 'other/deep/'],
    ['..', 'x/a.md', '', '', '..'],
    ['b.md', 'a.md', '', 'note: b.md', './note:%20b.md'],
    ['b.md', 'a.md', '', 'å 100%.md', 'å%20100%25.md'],
    ['x/a.md', 'x/a.md', '', 'x/x', 'x'],
  ];
  for (const [url, from, root, to, expected] of cases) assert.equal(retarget(url, from, root, to), expected, `${url} in ${from}, now ${to}`);
});
