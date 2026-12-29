// Where links and path fields lead (SPEC.md R-WID-10 and R-WID-12, [WID-5](../tickets/WID-5.md)).
import { isInside, pathFrom } from './files.ts';
import { lineOfKey } from './frontmatter.ts';
import type { Keys } from './frontmatter.ts';
import { contentOf } from './markdown.ts';
import type { Link } from './markdown.ts';
import { pathFieldValues } from './pathFields.ts';
import type { KnowledgeBase, MarkdownFile, Repository } from './repository.ts';

export type Target =
  /** A URL, or a description where OKF allows one. */
  | { kind: 'external' }
  /** A path that leaves the repository. */
  | { kind: 'outside' }
  /** A file or folder, from the repository root. It may not exist. The section is undefined without a `#`. */
  | { kind: 'path'; path: string; section: string | undefined };

/** A link in the text, or a path field in the frontmatter. */
export interface Reference {
  /** The target as it is written, without Markdown's or YAML's escapes. */
  url: string;
  target: Target;
  line: number;
  from: { link: Link } | { keys: Keys; field: string };
}

/** Every link and path field of a file that belongs to a knowledge base, or to none. */
export function referencesOf(file: MarkdownFile, base: KnowledgeBase | undefined): Reference[] {
  const root = base?.path ?? '';
  const links = contentOf(file).links.map((link): Reference => ({ url: link.url, target: resolve(link.url, file.path, root), line: link.line, from: { link } }));
  // Only a page has path fields. Elsewhere, `resource` can mean anything.
  const fields = base && file.kind === 'page' ? pathFieldValues(file.frontmatter, base.settings.pathFields) : [];
  return [
    ...fields.map(({ field, keys, value }): Reference => ({
      url: value,
      target: /^sources\[\d+\]\.resource$/.test(field) && isDescription(value) ? { kind: 'external' } : resolve(value, file.path, root),
      line: lineOfKey(file, keys),
      from: { keys, field },
    })),
    ...links,
  ];
}

/** A source can be described in words, such as "all queries in project X" (OKF 0.3 §5.1). */
function isDescription(value: string): boolean {
  if (/^\.{0,2}\//.test(value)) return false;
  return /\s/.test(value.trim()) || !(/\.mdx?([?#]|$)/.test(value) || /\/[^/]*\.\w+([?#]|$)/.test(value));
}

/** Resolve a target as OKF says. `root` is the folder that a leading `/` stands for. */
export function resolve(url: string, from: string, root: string): Target {
  const value = url.trim();
  if (/^([a-z][a-z0-9+.-]*:|\/\/)/i.test(value)) return { kind: 'external' };
  const [, rawPath, , rawSection] = /^([^?#]*)(\?[^#]*)?(?:#(.*))?$/s.exec(value)!;
  const section = rawSection === undefined ? undefined : decode(rawSection);
  const path = decode(rawPath!);
  if (path === '') return { kind: 'path', path: from, section };
  const start = path.startsWith('/') ? root.split('/') : from.split('/').slice(0, -1);
  const parts = start.filter((part) => part !== '');
  for (const part of path.split('/')) {
    if (part === '..') {
      if (parts.length === 0) return { kind: 'outside' };
      parts.pop();
    } else if (part !== '' && part !== '.') parts.push(part);
  }
  return { kind: 'path', path: parts.join('/'), section };
}

/**
 * A link's new target, when the file it leads to is now at `to` and the link itself is in `from`.
 * Keeps the form of the old one: relative or from the root, with its query and section.
 */
export function retarget(url: string, from: string, root: string, to: string): string {
  const [, oldPath, oldRest] = /^([^?#]*)(.*)$/s.exec(url.trim())!;
  const rest = encode(oldRest!, /[\s()<>\\]/g);
  const slash = oldPath!.endsWith('/') && to !== '' ? '/' : '';
  if (oldPath!.startsWith('/') && (to === root || isInside(to, root))) return `/${encodePath(to === root ? '' : pathFrom(root, to))}${to === root ? '' : slash}${rest}`;
  const here = from.split('/').slice(0, -1);
  const there = to === '' ? [] : to.split('/');
  let shared = 0;
  // The last part of `to` is a file or the folder itself, so it is never left out.
  while (shared < here.length && shared < there.length - 1 && here[shared] === there[shared]) shared++;
  const up = here.slice(shared).map(() => '..');
  const path = encodePath([...up, ...there.slice(shared)].join('/')) || '.';
  // A first part with a colon would read as a URL's scheme.
  const start = up.length === 0 && (oldPath!.startsWith('./') || /^[^/]*:/.test(path)) ? './' : '';
  return `${start}${path}${slash}${rest}`;
}

/** Encodes what would end the target or change its meaning, in Markdown and in a URL. Other letters stay readable. */
const encodePath = (path: string): string => encode(path, /[\s%?#()<>"\\`{}|^[\]]|&(?=#?\w+;)/g);

function encode(text: string, characters: RegExp): string {
  // encodeURIComponent leaves brackets as they are.
  return text.replace(characters, (character) => (/[()]/.test(character) ? `%${character.charCodeAt(0).toString(16)}` : encodeURIComponent(character)));
}

function decode(text: string): string {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
}

/** The innermost knowledge base that holds a path, whether or not the path exists. */
export function baseOf(repository: Repository, path: string): KnowledgeBase | undefined {
  return repository.bases
    .filter((base) => isInside(path, base.path))
    .reduce<KnowledgeBase | undefined>((inner, base) => (inner === undefined || base.path.length > inner.path.length ? base : inner), undefined);
}
