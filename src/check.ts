// Runs the rules over a repository (spec/TOOL_SPEC.md R-WID-17, [WID-3](../tickets/WID-3.md)).
import { comparePaths } from './files.ts';
import type { FileInput } from './files.ts';
import { lineOfKey } from './frontmatter.ts';
import { readRepository } from './repository.ts';
import type { PageId } from './ids.ts';
import { RULES } from './rules/index.ts';
import type { Rule } from './rules/rule.ts';
import type { BaseSettings, Settings, Severity } from './settings.ts';

export interface Finding {
  rule: string;
  severity: 'error' | 'warning';
  /** The file, from the repository root. */
  path: string;
  /** Left out when the finding is about the file as a whole. */
  line?: number;
  /** What to do about it. */
  message: string;
}

export interface CheckResult {
  /** In the order of their paths and lines. */
  findings: readonly Finding[];
  errors: number;
  warnings: number;
  bases: readonly {
    path: string;
    pages: number;
    /** How many of the pages are `.mdx`, which other OKF tools treat as plain files. */
    mdxPages: number;
  }[];
}

export interface CheckOptions {
  /** Settings to use in place of the ones in the files. */
  settings?: Settings;
  /** The IDs on the base branch, from `pageIds`. With them, `check` reports the ones that are gone. */
  baseIds?: readonly PageId[];
}

/** Check every knowledge base among the files. Throws a `SettingsError` for settings that can't be used. */
export function check(files: Iterable<FileInput>, options: CheckOptions = {}): CheckResult {
  const repository = readRepository(files, options.settings);
  const findings: Finding[] = [];
  for (const rule of RULES) {
    const bases = repository.bases.filter((base) => severityOf(rule, base.settings) !== 'off');
    if (bases.length === 0) continue;
    rule.check({
      repository,
      bases,
      baseIds: options.baseIds,
      report(base, { path, line, key }, message) {
        const severity = severityOf(rule, base?.settings ?? repository.settings);
        if (severity === 'off') return;
        const where = key ? lineOfKey(key.file, key.keys) : line;
        findings.push({ rule: rule.name, severity, path, ...(where === undefined ? {} : { line: where }), message });
      },
    });
  }
  findings.sort((a, b) => comparePaths(a.path, b.path) || (a.line ?? 0) - (b.line ?? 0));
  const count = (severity: Severity): number => findings.filter((finding) => finding.severity === severity).length;
  return {
    findings,
    errors: count('error'),
    warnings: count('warning'),
    bases: repository.bases.map(({ path, pages }) => ({ path, pages: pages.length, mdxPages: pages.filter((page) => page.format === 'mdx').length })),
  };
}

export function severityOf(rule: Pick<Rule, 'name' | 'severity'>, settings: BaseSettings): Severity {
  return Object.hasOwn(settings.rules, rule.name) ? settings.rules[rule.name]! : rule.severity;
}

/** The findings that weren't there before a change. Lines are left out, because an edit moves them. */
export function causedBy(before: CheckResult, after: CheckResult): Finding[] {
  const key = ({ rule, path, message }: Finding): string => JSON.stringify([rule, path, message]);
  const known = new Set(before.findings.map(key));
  return after.findings.filter((finding) => !known.has(key(finding)));
}
