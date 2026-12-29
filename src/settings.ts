// The settings in `.widger/config.json` (SPEC.md R-WID-4, [WID-2](../tickets/WID-2.md)).
import { normalizePath } from './files.ts';
import { isPathField } from './pathFields.ts';

export const SETTINGS_PATH = '.widger/config.json';

/** The version of SPEC.md that this library follows. */
export const SPEC_VERSION = '1.0';

/** Versions with the same major number can be read (R-WID-26). */
const SPEC_VERSIONS = /^1\.\d+$/;

export type Severity = 'error' | 'warning' | 'off';

/** The settings that a knowledge base can have for itself. All paths start at the repository root. */
export interface BaseSettings {
  /** Patterns for folders and files to leave out. */
  exclude: readonly string[];
  /** Path fields besides OKF's own. */
  pathFields: readonly string[];
  /** Page type → the path of its JSON Schema. */
  types: Readonly<Record<string, string>>;
  /** Paths of the description files for the viewer's own components. */
  components: readonly string[];
  index: 'manual' | 'generated';
  /** Only the rules that the settings name. */
  rules: Readonly<Record<string, Severity>>;
}

export interface Settings extends BaseSettings {
  spec: string;
  idKey: string;
  /** The knowledge bases, each with its full settings. Undefined when they are to be discovered. */
  bases: readonly (BaseSettings & { path: string })[] | undefined;
}

/** Whether `check` has to read a file's text, or only has to know that the file exists. */
export function needsText(path: string, settings: Settings): boolean {
  if (/\.mdx?$/.test(path) || path === SETTINGS_PATH || /(^|\/)immediately\.run\.json$/.test(path) || path.startsWith('.widger/libraries/')) return true;
  return [settings, ...(settings.bases ?? [])].some((own) => own.components.includes(path) || Object.values(own.types).includes(path));
}

/** The settings can't be used. `problems` has one sentence for each thing to correct. */
export class SettingsError extends Error {
  readonly problems: readonly string[];
  constructor(problems: readonly string[]) {
    super(`${SETTINGS_PATH}: ${problems.join('; ')}`);
    this.name = 'SettingsError';
    this.problems = problems;
  }
}

const SEVERITIES: readonly Severity[] = ['error', 'warning', 'off'];
const INDEX_WRITERS: readonly BaseSettings['index'][] = ['manual', 'generated'];

const NO_SETTINGS: BaseSettings = { exclude: [], pathFields: [], types: {}, components: [], index: 'manual', rules: {} };

/** Read the text of the settings file. Without one, every setting has its default. */
export function readSettings(text: string | undefined): Settings {
  const problems: string[] = [];
  let json: unknown = {};
  if (text !== undefined) {
    try {
      json = JSON.parse(text.replace(/^\uFEFF/, ''));
    } catch (error) {
      throw new SettingsError([`not valid JSON (${(error as Error).message})`]);
    }
  }
  if (!isObject(json)) throw new SettingsError(['has to be a JSON object']);

  const read = new Reader(problems);
  const own = read.baseSettings(json, '', NO_SETTINGS);
  const settings: Settings = {
    ...own,
    spec: read.text(json['spec'], 'spec', SPEC_VERSION, SPEC_VERSIONS, `a version that this tool knows, which is ${SPEC_VERSION} or another 1.x`),
    idKey: read.text(json['idKey'], 'idKey', 'x-widger-id', /^[^.\s]+(\.[^.\s]+)*$/, 'a frontmatter key such as "x-widger-id"'),
    bases: read.bases(json['bases'], own),
  };
  if (problems.length > 0) throw new SettingsError(problems);
  return settings;
}

/** Reads values and notes what is wrong with them, so that one run reports every problem. */
class Reader {
  readonly #problems: string[];
  constructor(problems: string[]) {
    this.#problems = problems;
  }

  /** `at` is the prefix for messages, such as `bases[0].`. */
  baseSettings(json: Record<string, unknown>, at: string, defaults: BaseSettings): BaseSettings {
    return {
      exclude: this.list(json['exclude'], `${at}exclude`, defaults.exclude, (value, where) => this.pattern(value, where)),
      pathFields: this.list(json['pathFields'], `${at}pathFields`, defaults.pathFields, (value, where) =>
        isPathField(value) ? value : this.#wrong(where, 'a field such as "x-example.editions[].resource"'),
      ),
      types: this.record(json['types'], `${at}types`, defaults.types, (value, where) => this.path(value, where)),
      components: this.list(json['components'], `${at}components`, defaults.components, (value, where) => this.path(value, where)),
      index: json['index'] === undefined ? defaults.index : (this.#oneOf(json['index'], `${at}index`, INDEX_WRITERS) ?? defaults.index),
      rules: {
        ...defaults.rules,
        ...this.record(json['rules'], `${at}rules`, {}, (value, where) => this.#oneOf(value, where, SEVERITIES)),
      },
    };
  }

  bases(json: unknown, defaults: BaseSettings): Settings['bases'] {
    if (json === undefined) return undefined;
    if (!Array.isArray(json)) return this.#wrong('bases', 'a list of objects');
    const seen = new Set<string>();
    return json.flatMap((entry: unknown, i) => {
      const at = `bases[${i}]`;
      if (!isObject(entry)) {
        this.#wrong(at, 'an object with a "path"');
        return [];
      }
      const path = this.path(entry['path'], `${at}.path`);
      if (path !== undefined && seen.has(path)) this.#problems.push(`${at}.path names the same folder as another entry`);
      if (path !== undefined) seen.add(path);
      return [{ ...this.baseSettings(entry, `${at}.`, defaults), path: path ?? '' }];
    });
  }

  text(value: unknown, where: string, fallback: string, form: RegExp, expected: string): string {
    if (value === undefined) return fallback;
    return typeof value === 'string' && form.test(value) ? value : (this.#wrong(where, expected) ?? fallback);
  }

  path(value: unknown, where: string): string | undefined {
    const path = typeof value === 'string' && value !== '' ? normalizePath(value) : undefined;
    return path ?? this.#wrong(where, 'a path from the repository root, such as "docs/knowledge"');
  }

  pattern(value: string, where: string): string | undefined {
    // `{a,b}` and `!a` are common in other tools. Here they would match nothing, without a word.
    if (/^!|[{}]/.test(value)) return this.#wrong(where, 'a pattern with only *, ** and ?');
    const path = normalizePath(value);
    return path || this.#wrong(where, 'a pattern from the repository root, such as "docs/drafts" or "**/*.tmp.md"');
  }

  list(json: unknown, where: string, fallback: readonly string[], item: (value: string, where: string) => string | undefined): readonly string[] {
    if (json === undefined) return fallback;
    if (!Array.isArray(json) || !json.every((value) => typeof value === 'string')) {
      return this.#wrong(where, 'a list of strings') ?? fallback;
    }
    return json.flatMap((value: string, i) => item(value, `${where}[${i}]`) ?? []);
  }

  record<T>(json: unknown, where: string, fallback: Readonly<Record<string, T>>, item: (value: unknown, where: string) => T | undefined): Readonly<Record<string, T>> {
    if (json === undefined) return fallback;
    if (!isObject(json)) return this.#wrong(where, 'an object') ?? fallback;
    const entries = Object.entries(json).map(([key, value]) => [key, item(value, `${where}["${key}"]`)] as const);
    return Object.fromEntries(entries.filter((entry): entry is [string, T] => entry[1] !== undefined));
  }

  #oneOf<T extends string>(value: unknown, where: string, allowed: readonly T[]): T | undefined {
    const found = allowed.find((option) => option === value);
    return found ?? this.#wrong(where, allowed.map((option) => `"${option}"`).join(' or '));
  }

  #wrong(where: string, expected: string): undefined {
    this.#problems.push(`${where} has to be ${expected}`);
    return undefined;
  }
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
