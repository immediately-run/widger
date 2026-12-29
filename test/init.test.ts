import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { COMMANDS, run } from '../src/cli/run.ts';
import { HELP } from '../src/cli/usage.ts';
import { parseBody, visit } from '../src/markdown.ts';
import { folder, onDisk } from './folder.ts';
import { page, ROOT_INDEX, withFrontmatter } from './helpers.ts';

const init = (root: string, path: string): ReturnType<typeof run> => run(['init', path], root);
const errorsOf = (root: string): number => JSON.parse(run(['check', '--json'], root).stdout!).errors;

/** Run init twice. The second time may change nothing. */
function initTwice(root: string, path: string): Record<string, string> {
  const first = init(root, path);
  assert.equal(first.code, 0, first.stderr);
  const files = onDisk(root);
  assert.match(init(root, path).stdout!, /^Nothing to change\n/);
  assert.deepEqual(onDisk(root), files);
  return files;
}

test('a new folder becomes a knowledge base without errors, and with room for a first page', () => {
  const root = folder({ 'README.md': '# Us\n' });
  const files = initTwice(root, 'docs/knowledge-base');
  assert.deepEqual(Object.keys(files), [
    ...['find-answer', 'reorganize', 'write-page'].map((name) => `.agents/skills/widger-${name}/SKILL.md`),
    ...['find-answer', 'reorganize', 'write-page'].map((name) => `.claude/skills/widger-${name}/SKILL.md`),
    '.widger/config.json', 'AGENTS.md', 'README.md', 'docs/knowledge-base/index.md',
  ]);
  assert.match(files['docs/knowledge-base/index.md']!, /^---\nokf_version: "0\.3"\ntitle: Knowledge base\n---\n/);
  assert.equal(run(['check', '--strict'], root).code, 0);
  const command = /widger (new .*)$/m.exec(init(root, 'docs/knowledge-base').stdout!)![1]!;
  assert.equal(run([...command.matchAll(/"([^"]*)"|(\S+)/g)].map((match) => match[1] ?? match[2]!), root).code, 0);
  assert.equal(errorsOf(root), 0);
});

test('changes no page, and only what it needs in other files', () => {
  const before = {
    'AGENTS.md': '# Ours\n\nBe kind.',
    'CLAUDE.md': '@AGENTS.md\n',
    '.widger/config.json': '{ "idKey": "x-ours",\n  "index": "manual" }',
    'kb/index.md': '---\n# Kept\ntitle: "All"\n---\nText\n',
    'kb/a.md': page(),
    'kb/b.mdx': withFrontmatter('type: Note', 'x-ours: b1'),
    'kb/notes.md': 'No type\n',
  };
  const root = folder(before);
  const files = initTwice(root, 'kb');
  assert.equal(errorsOf(root), 0);
  assert.equal(files['kb/index.md'], '---\n# Kept\ntitle: "All"\nokf_version: "0.3"\n---\nText\n');
  assert.ok(files['AGENTS.md']!.startsWith('# Ours\n\nBe kind.\n\n<!-- widger:start -->\n## Knowledge bases (Widger)\n'));
  assert.match(files['AGENTS.md']!, /The ID is `x-ours` in/);
  for (const path of ['CLAUDE.md', '.widger/config.json', 'kb/a.md', 'kb/b.mdx', 'kb/notes.md'] as const) assert.equal(files[path], before[path]);
  assert.match(init(root, 'kb').stdout!, /0 errors and 4 warnings\. widger check --fix adds missing IDs/);
});

test('a second knowledge base is added to the section, and nothing around it changes', () => {
  const root = folder({ 'AGENTS.md': '# Ours\r\n', 'one/index.md': 'Plain\r\n' });
  initTwice(root, 'one');
  assert.match(readFileSync(join(root, 'one/index.md'), 'utf8'), /^---\r\nokf_version: "0\.3"\r\n---\r\n\r\nPlain\r\n$/);
  writeFileSync(join(root, 'AGENTS.md'), `${readFileSync(join(root, 'AGENTS.md'), 'utf8')}After\r\n`);
  writeFileSync(join(root, 'one/index.md'), withFrontmatter('okf_version: "0.3"', 'description: What $& we know'));
  const files = initTwice(root, 'two');
  assert.match(files['AGENTS.md']!, /^# Ours\r\n\r\n<!-- widger:start -->\r\n[^]*knowledge bases:\r\n\r\n- \[`one\/`\]\(one\/index\.md\): What \$& we know\r\n- \[`two\/`\]\(two\/index\.md\)\r\n[^]*<!-- widger:end -->\r\nAfter\r\n$/);
  assert.doesNotMatch(files['AGENTS.md']!, /[^\r]\n/);
});

test('works with links between instruction files, ignored folders and changed skills', () => {
  const root = folder({ 'CLAUDE.md': '# Ours\n', '.gitignore': '.agents/\n', '.claude/skills/widger-write-page/SKILL.md': 'Mine\n' });
  symlinkSync('CLAUDE.md', join(root, 'AGENTS.md'));
  const { stderr } = init(root, '.');
  assert.match(stderr!, /Git ignores \.agents\/skills/);
  assert.match(stderr!, /\.claude\/skills\/widger-write-page\/SKILL\.md differs/);
  assert.match(readFileSync(join(root, 'CLAUDE.md'), 'utf8'), /^# Ours\n\n<!-- widger:start -->/);
  assert.equal(existsSync(join(root, '.agents')), false);
  assert.equal(readFileSync(join(root, '.claude/skills/widger-write-page/SKILL.md'), 'utf8'), 'Mine\n');
  assert.equal(errorsOf(root), 0);
});

test('--grove adds a marker and a home page, and changes no existing file', () => {
  const before = { 'kb/index.md': withFrontmatter('okf_version: "0.3"', 'title: "Ours: all"', 'description: What <we> know'), 'kb/a.md': withFrontmatter('type: Note', 'x-widger-id: a1') };
  const root = folder(before);
  const plain = initTwice(root, 'kb');
  assert.equal(run(['init', 'kb', '--grove'], root).code, 0);
  const files = onDisk(root);
  const added = Object.keys(files).filter((path) => !Object.hasOwn(plain, path));
  assert.deepEqual(added, ['kb/home.mdx', 'kb/immediately.run.json']);
  for (const [path, text] of Object.entries(plain)) assert.equal(files[path], text);
  assert.deepEqual(JSON.parse(files['kb/immediately.run.json']!), { opensWith: { task: 'open-wiki', version: '1.0' }, kind: 'wiki' });
  assert.equal(files['kb/home.mdx'], '---\ntitle: "Ours: all"\nsite: "Ours: all"\ndescription: What <we> know\nrender: safe\n---\n\nWhat \\<we\\> know\n\nStart at the [contents](index.md).\n');
  assert.equal(errorsOf(root), 0);
  assert.match(run(['init', 'kb', '--grove'], root).stdout!, /^Nothing to change/);

  const own = folder({ 'home.mdx': 'Ours\n', 'immediately.run.json': '{}\n' });
  assert.equal(run(['init', '.', '--grove'], own).code, 0);
  assert.deepEqual([onDisk(own)['home.mdx'], onDisk(own)['immediately.run.json']], ['Ours\n', '{}\n']);
});

test('writes nothing when it can not finish', () => {
  for (const [path, files] of [
    ['kb', { '.widger/config.json': '{"bases":[{"path":"other"}]}', 'other/index.md': ROOT_INDEX }],
    ['kb', { '.widger/config.json': '{"exclude":["kb"]}' }],
    ['.hidden', {}],
    ['file', { file: '' }],
    ['../out', {}],
    ['kb', { 'AGENTS.md': '<!-- widger:start -->\n' }],
  ] as [string, Record<string, string>][]) {
    const root = folder(files);
    assert.equal(init(root, path).code, 2, path);
    assert.deepEqual(onDisk(root), files);
  }
});

test('the skills and the section name only commands that exist', () => {
  const root = new URL('..', import.meta.url).pathname;
  const texts = [...readdirSync(`${root}skills`).map((name) => {
    const text = readFileSync(`${root}skills/${name}/SKILL.md`, 'utf8');
    assert.match(text, new RegExp(`^---\nname: ${name}\ndescription: .{50,1024}\n---\n`));
    return text;
  }), readFileSync(`${root}templates/AGENTS.section.md`, 'utf8')];
  assert.equal(texts.length, 4);
  const commands: string[] = [];
  for (const text of texts) {
    visit(parseBody(text, false), (node) => {
      if (node.type === 'inlineCode' || node.type === 'code') commands.push(...[...node.value.matchAll(/^\s*widger (.*(?:\\\n.*)*)/gm)].map((match) => match[1]!));
    });
  }
  assert.ok(commands.length > 15);
  for (const command of commands) {
    assert.ok(Object.hasOwn(COMMANDS, command.split(' ')[0]!), command);
    for (const [option] of command.matchAll(/--[a-z-]+/g)) assert.ok(HELP.includes(option), command);
  }
});

test('the package holds the skills and the section', () => {
  const listed = execFileSync('npm', ['pack', '--dry-run', '--json', '--ignore-scripts'], { cwd: new URL('..', import.meta.url).pathname, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  const paths = (JSON.parse(listed) as { files: { path: string }[] }[])[0]!.files.map((file) => file.path);
  for (const path of ['skills/widger-find-answer/SKILL.md', 'skills/widger-write-page/SKILL.md', 'skills/widger-reorganize/SKILL.md', 'templates/AGENTS.section.md']) assert.ok(paths.includes(path), path);
});
