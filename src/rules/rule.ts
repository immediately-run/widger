// What a rule is ([WID-3](../../tickets/WID-3.md)).
import type { Keys } from '../frontmatter.ts';
import type { PageId } from '../ids.ts';
import type { KnowledgeBase, MarkdownFile, Repository } from '../repository.ts';
import type { Severity } from '../settings.ts';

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
  /** The IDs that the base branch has. Undefined when there is nothing to compare with. */
  baseIds: readonly PageId[] | undefined;
  /** Without a knowledge base, the repository's own settings decide the severity. */
  report(base: KnowledgeBase | undefined, place: Place, message: string): void;
}

export interface Rule {
  name: string;
  /** The severity unless the settings give another. */
  severity: Exclude<Severity, 'off'>;
  check(context: CheckContext): void;
}

/** The place of a key in a file's frontmatter. */
export const at = (file: MarkdownFile, ...keys: Keys): Place => ({ path: file.path, key: { file, keys } });
