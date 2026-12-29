import type { FileInput, PageId } from '../src/index.ts';

/** Files from an object of path → text. `null` stands for a file that isn't text. */
export function files(texts: Record<string, string | null>): FileInput[] {
  return Object.entries(texts).map(([path, text]) => (text === null ? { path } : { path, text }));
}

export const ROOT_INDEX = '---\nokf_version: "0.3"\n---\n\n# Contents\n';

export const page = (type = 'Note'): string => `---\ntype: ${type}\n---\n\nText.\n`;

/** A Markdown file with the given frontmatter lines. */
export const withFrontmatter = (...lines: string[]): string => `---\n${lines.join('\n')}\n---\n\nText.\n`;

/** What one rule makes of a small repository. Each example has to pass or be reported by that rule. */
export interface Example {
  name: string;
  files: Record<string, string | null>;
  /** The IDs on the base branch, for the rule that compares with it. */
  baseIds?: PageId[];
}

export interface ReportedExample extends Example {
  /** Every finding of the rule, as `path:line`, or `path` alone when it is about the whole file. */
  reports: string[];
}

export interface RuleExamples {
  passes: Example[];
  reported: ReportedExample[];
}
