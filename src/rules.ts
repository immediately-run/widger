// What a rule is, and all of them (SPEC.md R-WID-17, [WID-3](../tickets/WID-3.md)).
import type { FrontmatterError } from '@immediately-run/mdx-plugins/frontmatter';
import { comparePaths, textOf } from './files.ts';
import type { Keys } from './frontmatter.ts';
import { allowKeys, OKF_FIELDS, parseOkfVersion, schemaFindings, schemaProblem } from './okforest.ts';
import type { KnowledgeBase, MarkdownFile, Repository } from './repository.ts';
import { SettingsError } from './settings.ts';
import type { Severity } from './settings.ts';

/** Where a rule found something: a line, a key in the frontmatter, or neither for the whole file. */
export interface Place {
  path: string;
  line?: number;
  key?: { file: MarkdownFile; keys: Keys };
}

export interface CheckContext {
  repository: Repository;
  /** The knowledge bases that have this rule on. */
  bases: readonly KnowledgeBase[];
  report(base: KnowledgeBase, place: Place, message: string): void;
}

export interface Rule {
  name: string;
  /** The severity unless the settings give another. */
  severity: Exclude<Severity, 'off'>;
  check(context: CheckContext): void;
}

const at = (file: MarkdownFile, ...keys: Keys): Place => ({ path: file.path, key: { file, keys } });

const frontmatterInvalid: Rule = {
  name: 'frontmatter-invalid',
  severity: 'error',
  check({ bases, report }) {
    for (const base of bases) {
      for (const file of base.markdown) {
        if (file.error) report(base, { path: file.path, line: file.error.line ?? 1 }, `${FRONTMATTER_FAULTS[file.error.kind]}: ${file.error.message}`);
      }
    }
  },
};

const FRONTMATTER_FAULTS: Record<FrontmatterError['kind'], string> = {
  yaml: "Correct the frontmatter, which isn't valid YAML",
  'not-a-map': 'Write the frontmatter as "key: value" lines',
  'not-json': 'Use only text, numbers, true or false, lists and maps in the frontmatter',
};

const okfVersion: Rule = {
  name: 'okf-version',
  severity: 'error',
  check({ bases, report }) {
    for (const base of bases) {
      const index = base.markdown.find((file) => file.path === (base.path === '' ? 'index.md' : `${base.path}/index.md`));
      const value = index?.frontmatter['okf_version'] ?? null;
      if (index === undefined || value === null) continue;
      const version = parseOkfVersion(value);
      if (version?.major !== 0 || version.minor !== 3) {
        report(base, at(index, 'okf_version'), `Set okf_version to "0.3", the version that Widger reads, and check the pages against it. It is ${JSON.stringify(value)}`);
      }
    }
  },
};

const typeMissing: Rule = {
  name: 'type-missing',
  severity: 'warning',
  check({ bases, report }) {
    for (const base of bases) {
      for (const file of base.markdown) {
        const name = file.path.slice(file.path.lastIndexOf('/') + 1);
        if (file.kind !== 'other' || file.error || name === 'home.mdx' || name.startsWith('_')) continue;
        report(base, at(file, 'type'), 'Add a type to the frontmatter to make this a page, or list the file in exclude');
      }
    }
  },
};

const typeSchema: Rule = {
  name: 'type-schema',
  severity: 'error',
  check({ repository, bases, report }) {
    for (const base of bases) {
      const schemas = new Map(Object.entries(base.settings.types).map(([type, path]) => [type, { path, schema: readSchema(repository, type, path) }]));
      for (const page of base.pages) {
        const known = schemas.get(page.type);
        if (!known) continue;
        for (const { path, message } of schemaFindings(known.schema, page.frontmatter, page.type, known.path)) report(base, at(page, ...path), message);
      }
    }
  },
};

function readSchema(repository: Repository, type: string, path: string): Record<string, unknown> {
  const wrong = (why: string): SettingsError => new SettingsError([`types["${type}"] can't be used: ${path} ${why}`]);
  if (!repository.files.has(path)) throw wrong("doesn't exist");
  let schema: unknown;
  try {
    schema = JSON.parse(textOf(repository.files, path));
  } catch (error) {
    throw wrong(`isn't valid JSON (${(error as Error).message})`);
  }
  const problem = schemaProblem(schema, path);
  if (problem !== undefined) throw wrong(`isn't a schema for frontmatter. ${problem}`);
  // A schema that allows no other fields must not refuse OKF's own fields, or the ID that Widger adds.
  return allowKeys(schema as Record<string, unknown>, [...OKF_FIELDS, repository.settings.idKey.split('.')[0]!]);
}

const pathCase: Rule = {
  name: 'path-case',
  severity: 'error',
  check({ bases, report }) {
    for (const base of bases) {
      const seen = new Map<string, string>();
      for (const path of [...base.files].sort(comparePaths)) {
        const first = seen.get(path.toLowerCase());
        if (first === undefined) seen.set(path.toLowerCase(), path);
        else report(base, { path }, `Rename this file or ${first}. Their paths differ only in case, so macOS and Windows can keep only one of them`);
      }
    }
  },
};

export const RULES: readonly Rule[] = [frontmatterInvalid, okfVersion, typeMissing, typeSchema, pathCase];
