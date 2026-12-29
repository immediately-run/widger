import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { check } from '../src/index.ts';
import { RULES } from '../src/rules.ts';
import { EXAMPLES } from './examples/index.ts';
import { files } from './helpers.ts';
import type { RuleExamples } from './helpers.ts';

const findingsOf = (rule: string, repository: Record<string, string | null>): string[] =>
  check(files(repository))
    .findings.filter((finding) => finding.rule === rule)
    .map(({ path, line }) => (line === undefined ? path : `${path}:${line}`));

for (const [rule, { passes, reported }] of Object.entries(EXAMPLES)) {
  for (const example of passes) test(`${rule} passes: ${example.name}`, () => assert.deepEqual(findingsOf(rule, example.files), []));
  for (const example of reported) test(`${rule} reports: ${example.name}`, () => assert.deepEqual(findingsOf(rule, example.files), example.reports));
}

const withoutExamples = (rules: readonly string[], examples: Record<string, RuleExamples>): string[] =>
  rules.filter((rule) => !examples[rule]?.passes.length || !examples[rule].reported.some((example) => example.reports.length > 0));

test('every rule has an example that passes and one that it reports', () => {
  assert.deepEqual(withoutExamples(RULES.map((rule) => rule.name), EXAMPLES), []);
});

test('that check finds a rule with no examples, no passing one or no reported one', () => {
  const good = { name: '', files: {} };
  assert.deepEqual(withoutExamples(['a', 'b', 'c', 'd'], {
    b: { passes: [], reported: [{ ...good, reports: ['x'] }] },
    c: { passes: [good], reported: [{ ...good, reports: [] }] },
    d: { passes: [good], reported: [{ ...good, reports: ['x'] }] },
  }), ['a', 'b', 'c']);
});

/** The rules in SPEC.md that later tickets build. */
const NOT_BUILT = new Set([
  'id-missing', 'id-invalid', 'id-duplicate', 'id-removed', 'link-broken', 'link-section', 'pagelink-invalid', 'pagelink-stale',
  'mdx-invalid', 'mdx-not-ready', 'library-undescribed', 'component-unknown', 'component-props', 'page-unlisted', 'index-stale',
]);

test('the rules and their severities are those in SPEC.md', () => {
  const spec = readFileSync(new URL('../SPEC.md', import.meta.url), 'utf8');
  const table = [...spec.matchAll(/^ *\| `([a-z-]+)` \| (error|warning) \|/gm)].map(([, name, severity]) => `${name} ${severity}`);
  assert.equal(table.length, 20);
  assert.deepEqual(RULES.map(({ name, severity }) => `${name} ${severity}`).sort(), table.filter((row) => !NOT_BUILT.has(row.split(' ')[0]!)).sort());
});
