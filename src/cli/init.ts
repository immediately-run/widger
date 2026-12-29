// The `init` command (spec/TOOL_SPEC.md R-WID-21 and R-WID-24, [WID-10](../../tickets/WID-10.md)).
import { readdirSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { parseArgs } from 'node:util';
import { check } from '../check.ts';
import { changeFields, renderValue } from '../fields.ts';
import { withChanges } from '../files.ts';
import type { Change, FileInput } from '../files.ts';
import { escapeText } from '../markdown.ts';
import { readMarkdown, readRepository } from '../repository.ts';
import { readSettings, SETTINGS_PATH, SPEC_VERSION } from '../settings.ts';
import { findRoot, fromRoot, isIgnored, readFiles, writeChanges } from './git.ts';
import { count, UsageError } from './usage.ts';
import type { Output } from './usage.ts';

/** `skills/` and `templates/` are beside `src/` and, in the package, beside `dist/`. */
const PACKAGE = join(import.meta.dirname, '../..');

const SECTION_START = '<!-- widger:start -->';
const SECTION_END = '<!-- widger:end -->';

export function runInit(args: string[], folder: string): Output {
  const { values, positionals } = parseArgs({ args, allowPositionals: true, options: { grove: { type: 'boolean' } } });
  const [typed, ...more] = positionals;
  if (typed === undefined || more.length > 0) throw new UsageError('Usage: widger init FOLDER [--grove]');
  const root = findRoot(folder);
  const files = readFiles(root);
  const path = fromRoot(root, folder, typed);

  const planned = new Map(files.map((file) => [file.path, file]));
  const add = (changes: readonly Change[]): void => changes.forEach((change) => planned.set(change.path, change));
  const notes: string[] = [];
  add(settingsFile(planned, path));
  add(rootIndex(planned, path, path === '' ? basename(root) : basename(path)));
  if (!readRepository(planned.values()).bases.some((base) => base.path === path)) {
    throw new UsageError(`${path} can't be a knowledge base: the settings exclude it, or a name in it starts with a dot. Nothing was written`);
  }
  if (values.grove) add(groveFiles(planned, path));
  add(agentsSection(planned, notes));
  add(skillFiles(root, planned, notes));

  const before = new Map(files.map((file) => [file.path, file]));
  const changes = [...planned.values()].filter((file): file is Change => before.get(file.path) !== file && file.text !== before.get(file.path)?.text);
  writeChanges(root, files, { changes });
  const { errors, warnings } = check([...withChanges(files, changes), ...changes.filter((change) => !before.has(change.path))]);
  const done = changes.map((change) => `${change.path}: ${before.has(change.path) ? 'changed' : 'written'}`);
  if (done.length === 0) done.push('Nothing to change');
  const next = errors + warnings > 0
    ? `widger check reports ${count(errors, 'error')} and ${count(warnings, 'warning')}. widger check --fix adds missing IDs.`
    : `Add a page with: widger new ${path === '' ? '' : `${path}/`}first-page.md --type Note --title "First page"`;
  return { code: 0, stdout: [...done, '', next].join('\n'), ...(notes.length > 0 ? { stderr: notes.join('\n') } : {}) };
}

type Files = ReadonlyMap<string, FileInput>;

function settingsFile(files: Files, path: string): Change[] {
  const text = files.get(SETTINGS_PATH)?.text;
  if (typeof text !== 'string') return [{ path: SETTINGS_PATH, text: `${JSON.stringify({ spec: SPEC_VERSION }, null, 2)}\n` }];
  const { bases } = readSettings(text);
  if (bases && !bases.some((base) => base.path === path)) {
    throw new UsageError(`${SETTINGS_PATH} lists the knowledge bases. Add { "path": ${JSON.stringify(path)} } to its "bases" first. Nothing was written`);
  }
  return [];
}

/** The `index.md` with the `okf_version` that makes the folder a knowledge base. */
function rootIndex(files: Files, folder: string, name: string): Change[] {
  if (files.has(folder)) throw new UsageError(`${folder} is a file. Nothing was written`);
  const path = folder === '' ? 'index.md' : `${folder}/index.md`;
  const existing = files.get(path);
  if (existing) {
    if (typeof existing.text !== 'string') throw new UsageError(`${path} is a symbolic link. Nothing was written`);
    const file = readMarkdown(path, existing.text);
    if (file.error || (file.frontmatter['okf_version'] ?? null) !== null) return [];
    const lineEnd = existing.text.includes('\r\n') ? '\r\n' : '\n';
    const hasFrontmatter = file.bodyStart > 0 && Object.keys(file.frontmatter).length > 0;
    return [{ path, text: hasFrontmatter ? changeFields(file, { okf_version: '0.3' }) : `---${lineEnd}okf_version: "0.3"${lineEnd}---${lineEnd}${lineEnd}${existing.text.slice(file.bodyStart)}` }];
  }
  const words = name.replace(/[-_\s]+/g, ' ').trim();
  const title = words.charAt(0).toUpperCase() + words.slice(1);
  const index = changeFields(readMarkdown(path, `---\nokf_version: "0.3"\n---\n\n# Contents\n\nLink to each page here, with a few words on what it answers.\n`), { title });
  return [{ path, text: index }];
}

/**
 * What Grove needs to open the folder as a wiki: a marker that names the viewer, and a home page
 * ([WID-11](../../tickets/WID-11.md)). The pages stay as they are, `.md` ones too.
 */
function groveFiles(files: Files, folder: string): Change[] {
  const [marker, home, index] = ['immediately.run.json', 'home.mdx', 'index.md'].map((name) => (folder === '' ? name : `${folder}/${name}`)) as [string, string, string];
  const { title, description } = readMarkdown(index, files.get(index)!.text!).frontmatter;
  const name = typeof title === 'string' ? title : 'Knowledge base';
  // `site` is the name at the top of the wiki. Safe mode shows the content of pages, and runs no code from them.
  const fields = { title: name, site: name, ...(typeof description === 'string' ? { description } : {}), render: 'safe' };
  const lines = Object.entries(fields).map(([key, value]) => `${key}: ${renderValue(value)}`);
  const text = `---\n${lines.join('\n')}\n---\n\n${typeof description === 'string' ? `${escapeText(description).trim()}\n\n` : ''}Start at the [contents](index.md).\n`;
  return [
    { path: marker, text: `${JSON.stringify({ opensWith: { task: 'open-wiki', version: '1.0' }, kind: 'wiki' }, null, 2)}\n` },
    { path: home, text },
  ].filter((change) => !files.has(change.path));
}

/** The section in `AGENTS.md`. It is written again when the knowledge bases change, and only between its markers. */
function agentsSection(files: Files, notes: string[]): Change[] {
  // Some repositories have AGENTS.md as a link to CLAUDE.md, or the other way round.
  const path = files.get('AGENTS.md')?.text === null && typeof files.get('CLAUDE.md')?.text === 'string' ? 'CLAUDE.md' : 'AGENTS.md';
  const text = files.get(path)?.text;
  if (text === null) {
    notes.push(`${path} is a symbolic link, so the section about knowledge bases was not added`);
    return [];
  }
  const { bases, settings } = readRepository(files.values());
  const list = bases.map((base) => {
    const index = base.path === '' ? 'index.md' : `${base.path}/index.md`;
    const about = base.markdown.find((file) => file.path === index)?.frontmatter['description'];
    return `- [\`${base.path === '' ? 'the whole repository' : `${base.path}/`}\`](${encodeURI(index)})${typeof about === 'string' ? `: ${about.replace(/\s+/g, ' ').trim()}` : ''}`;
  });
  const body = readFileSync(join(PACKAGE, 'templates/AGENTS.section.md'), 'utf8')
    .replace('{{BASES}}', () => `This repository's ${bases.length === 1 ? 'knowledge base' : 'knowledge bases'}:\n\n${list.join('\n')}`)
    .replace('{{ID_KEY}}', () => settings.idKey);
  const section = `${SECTION_START}\n${body}${SECTION_END}`;

  const claude = files.get('CLAUDE.md')?.text;
  if (path === 'AGENTS.md' && claude !== null && !claude?.includes('AGENTS.md')) notes.push('Claude Code reads CLAUDE.md. Put the line @AGENTS.md in it, so that it finds the section about knowledge bases');
  if (text === undefined) return [{ path, text: `# Agent instructions\n\n${section}\n` }];
  const written = text.includes('\r\n') ? section.replace(/\n/g, '\r\n') : section;
  const [start, end] = [text.indexOf(SECTION_START), text.indexOf(SECTION_END)];
  if (start !== -1 && end > start) return [{ path, text: text.slice(0, start) + written + text.slice(end + SECTION_END.length) }];
  if (start !== -1 || end !== -1) throw new UsageError(`${path} has only one of the lines ${SECTION_START} and ${SECTION_END}. Nothing was written`);
  const newLine = text.includes('\r\n') ? '\r\n' : '\n';
  return [{ path, text: `${text}${text === '' || text.endsWith('\n') ? '' : newLine}${text === '' ? '' : newLine}${written}${newLine}` }];
}

/** Real copies in both places where agents look, because a link doesn't work in every checkout. */
function skillFiles(root: string, files: Files, notes: string[]): Change[] {
  return ['.agents/skills', '.claude/skills'].flatMap((folder): Change[] => {
    // `.claude/skills` may be a link to the other folder, which then has the skills already.
    if ([folder, folder.split('/')[0]!].some((path) => files.get(path)?.text === null)) return [];
    if (isIgnored(root, `${folder}/widger-write-page/SKILL.md`)) {
      notes.push(`Git ignores ${folder}, so the skills were not added there`);
      return [];
    }
    return readdirSync(join(PACKAGE, 'skills')).sort().flatMap((name): Change[] => {
      const [path, text] = [`${folder}/${name}/SKILL.md`, readFileSync(join(PACKAGE, 'skills', name, 'SKILL.md'), 'utf8')];
      if (!files.has(path)) return [{ path, text }];
      if (files.get(path)?.text?.replace(/\r\n/g, '\n') !== text) notes.push(`${path} differs from this version of Widger, and was left alone. To update it, delete it and run widger init again`);
      return [];
    });
  });
}
