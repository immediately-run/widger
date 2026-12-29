// The `check` command ([WID-3](../../tickets/WID-3.md), [WID-4](../../tickets/WID-4.md)).
import { randomBytes } from 'node:crypto';
import { parseArgs } from 'node:util';
import { check } from '../check.ts';
import type { CheckResult, Finding } from '../check.ts';
import { withChanges } from '../files.ts';
import { fix } from '../fix.ts';
import { findRoot, idsAtBase, readFiles, writeChanges } from './git.ts';
import { count, UsageError } from './usage.ts';
import type { Output } from './usage.ts';

export function runCheck(args: string[], folder: string): Output {
  const { values } = parseArgs({
    args,
    options: { against: { type: 'string' }, fix: { type: 'boolean' }, strict: { type: 'boolean' }, json: { type: 'boolean' } },
  });
  const root = findRoot(folder);
  let files = readFiles(root);
  const baseIds = values.against === undefined ? undefined : idsAtBase(root, values.against);
  const changes = values.fix ? fix(files, { random: randomBytes }) : [];
  if (changes.length > 0) {
    writeChanges(root, files, { changes: changes });
    files = withChanges(files, changes);
  }
  const result = check(files, baseIds ? { baseIds } : {});
  if (result.bases.length === 0) {
    throw new UsageError('There is no knowledge base in this repository: no index.md with okf_version in its frontmatter');
  }
  const fixed = changes.map((change) => change.path);
  const failed = result.errors > 0 || (values.strict === true && result.warnings > 0);
  return { code: failed ? 1 : 0, stdout: values.json ? JSON.stringify(values.fix ? { ...result, fixed } : result, null, 2) : [...fixed.map((path) => `${path}: repaired`), describe(result)].join('\n') };
}

function describe(result: CheckResult): string {
  const lines = result.findings.map(describeFinding);
  const pages = result.bases.reduce((sum, base) => sum + base.pages, 0);
  const mdxPages = result.bases.reduce((sum, base) => sum + base.mdxPages, 0);
  if (lines.length > 0) lines.push('');
  lines.push(`${count(result.errors, 'error')} and ${count(result.warnings, 'warning')} in ${count(pages, 'page')}, in ${count(result.bases.length, 'knowledge base')}.`);
  if (mdxPages > 0) lines.push(`Other OKF tools treat ${count(mdxPages, '.mdx page')} as plain files.`);
  return lines.join('\n');
}

export function describeFinding({ path, line, severity, message, rule }: Finding): string {
  return `${path}${line === undefined ? '' : `:${line}`}: ${severity}: ${message} [${rule}]`;
}
