// Which components a knowledge base can use (SPEC.md R-WID-15, spec/TOOL_SPEC.md R-WID-29, [WID-6](../tickets/WID-6.md)).
import { textOf } from './files.ts';
import type { KnowledgeBase, Repository } from './repository.ts';
import { SettingsError } from './settings.ts';

/** Property name → its type as the description file writes it, such as `string?`. */
export type Properties = Readonly<Record<string, string>>;

export interface Library {
  name: string;
  /** What is wrong with its entry, or with the repository's copy of its description file. */
  problem?: string;
}

export interface Components {
  /** Component name → its properties, or undefined when its description lists none. */
  known: ReadonlyMap<string, Properties | undefined>;
  libraries: readonly Library[];
  /** Whether a name that isn't in `known` is certainly wrong. */
  complete: boolean;
}

/** Built in, so that it can be checked without any description file (R-WID-11). */
const BUILT_IN: Record<string, Properties> = { PageLink: { id: 'page-id', children: 'node' } };

export const markerPath = (base: KnowledgeBase): string => (base.path === '' ? 'immediately.run.json' : `${base.path}/immediately.run.json`);

export function componentsOf(repository: Repository, base: KnowledgeBase): Components {
  const known = new Map<string, Properties | undefined>();
  const add = (components: Record<string, Properties | undefined>): void => {
    for (const [name, properties] of Object.entries(components)) if (!known.has(name)) known.set(name, properties);
  };
  add(BUILT_IN);
  for (const path of base.settings.components) {
    const wrong = (why: string): SettingsError => new SettingsError([`components can't use ${path}, which ${why}`]);
    if (!repository.files.has(path)) throw wrong("doesn't exist");
    const read = readDescription(textOf(repository.files, path));
    if (typeof read === 'string') throw wrong(read);
    add(read);
  }
  const libraries = declaredLibraries(repository, base).map(([name, source]): Library => {
    const { components, problem } = readLibrary(repository, name, source);
    if (components) add(components);
    return problem === undefined ? { name } : { name, problem };
  });
  return { known, libraries, complete: base.settings.components.length > 0 && libraries.every((library) => library.problem === undefined) };
}

function declaredLibraries(repository: Repository, base: KnowledgeBase): [string, unknown][] {
  const text = repository.files.get(markerPath(base));
  if (typeof text !== 'string') return [];
  const marker = parseObject(text);
  const libraries = marker?.['libraries'];
  return isObject(libraries) ? Object.entries(libraries) : [];
}

function readLibrary(repository: Repository, name: string, source: unknown): { components?: Record<string, Properties | undefined>; problem?: string } {
  const [, owner, repo, commit] = /^github:([A-Za-z0-9-]+)\/([A-Za-z0-9._-]+)#([0-9a-f]{40})$/.exec(typeof source === 'string' ? source : '') ?? [];
  if (!commit) return { problem: `Write the library "${name}" as github:<owner>/<repository>#<commit>, with all 40 characters of the commit` };
  // The name goes into a file name and into a command that people paste into a terminal.
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(name)) return { problem: `Rename the library "${name}". A name has only letters, digits, ".", "_" and "-"` };
  const path = `.widger/libraries/${name}@${commit}.json`;
  const url = `https://raw.githubusercontent.com/${owner}/${repo}/${commit}/component-library.json`;
  const download = `mkdir -p .widger/libraries && curl -fsSL -o ${path} ${url}`;
  const text = repository.files.get(path);
  if (typeof text !== 'string') return { problem: `Download the description of the library "${name}" for the commit it is pinned to: ${download}` };
  const read = readDescription(text);
  return typeof read === 'string' ? { problem: `Download ${path} again, which ${read}: ${download}` } : { components: read };
}

/** The components in a description file, or what is wrong with it. */
function readDescription(text: string): Record<string, Properties | undefined> | string {
  const json = parseObject(text);
  if (!json) return "isn't a JSON object";
  const components = json['components'];
  if (!isObject(components)) return 'has no "components" object';
  const found: Record<string, Properties | undefined> = {};
  for (const [name, description] of Object.entries(components)) {
    const properties = isObject(description) ? description['props'] : null;
    if (properties !== undefined && !(isObject(properties) && Object.values(properties).every((type) => typeof type === 'string'))) {
      return `describes "${name}" in a way that can't be read`;
    }
    found[name] = properties as Properties | undefined;
  }
  return found;
}

export const isOptional = (type: string): boolean => type.trim().endsWith('?');

/**
 * Whether a literal attribute fits a property type. `null` is an attribute without a value. A type
 * that isn't known here, such as `string[]`, takes anything, because the description may be newer.
 */
export function fits(type: string, value: string | null): boolean {
  return type.trim().replace(/\?$/, '').split('|').some((option) => {
    const name = option.trim();
    const quoted = /^(["'])(.*)\1$/.exec(name);
    if (quoted) return value === quoted[2];
    if (name === 'boolean') return value === null || value === 'true' || value === 'false';
    if (name === 'number') return value !== null && value.trim() !== '' && Number.isFinite(Number(value));
    if (name === 'string' || name === 'node' || name === 'page-id') return value !== null;
    return true;
  });
}

function parseObject(text: string): Record<string, unknown> | undefined {
  try {
    const json: unknown = JSON.parse(text.replace(/^\uFEFF/, ''));
    return isObject(json) ? json : undefined;
  } catch {
    return undefined;
  }
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
