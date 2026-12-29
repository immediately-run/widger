import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { check, needsText, readSettings, SettingsError } from '../src/index.ts';
import type { FileInput } from '../src/index.ts';
import { files, page, ROOT_INDEX } from './helpers.ts';

const config = (settings: object): Record<string, string> => ({ '.widger/config.json': JSON.stringify(settings) });

test("Google's sample bundles give no errors", () => {
  const root = fileURLToPath(new URL('google-bundles/', import.meta.url));
  const settings = readSettings(undefined);
  const bundles = readdirSync(root, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry): FileInput => {
      const path = `${entry.parentPath}/${entry.name}`.replaceAll('\\', '/').slice(root.length).replace(/^\//, '');
      return needsText(path, settings) ? { path, text: readFileSync(root + path, 'utf8') } : { path };
    });
  const result = check(bundles);
  assert.deepEqual(result.bases.map((base) => base.path), ['acme_retail', 'crypto_bitcoin', 'ga4', 'stackoverflow']);
  assert.ok(result.bases.reduce((sum, base) => sum + base.pages, 0) > 50);
  assert.deepEqual(result.findings.filter((finding) => finding.severity === 'error'), []);
});

test('settings change the severity of a rule, for all or for one knowledge base', () => {
  const texts = { 'a/index.md': ROOT_INDEX, 'a/x.md': 'x\n', 'b/index.md': ROOT_INDEX, 'b/x.md': 'x\n', 'c/index.md': ROOT_INDEX, 'c/x.md': 'x\n' };
  const result = check(files({
    ...texts,
    ...config({ rules: { 'type-missing': 'error' }, bases: [{ path: 'a' }, { path: 'b', rules: { 'type-missing': 'off' } }, { path: 'c', rules: { 'type-missing': 'warning' } }] }),
  }));
  assert.deepEqual(result.findings.map(({ path, severity }) => [path, severity]), [['a/x.md', 'error'], ['c/x.md', 'warning']]);
  assert.deepEqual([result.errors, result.warnings], [1, 1]);
});

test('counts pages, and the .mdx ones among them', () => {
  assert.deepEqual(check(files({ 'index.md': ROOT_INDEX, 'a.md': page(), 'b.mdx': page() })).bases, [{ path: '', pages: 2, mdxPages: 1 }]);
});

test('refuses a type schema that can not be used', () => {
  const problem = (schema: string | undefined): string => {
    try {
      check(files({ 'index.md': ROOT_INDEX, ...(schema === undefined ? {} : { 's.json': schema }), ...config({ types: { Note: 's.json' } }) }));
    } catch (error) {
      assert.ok(error instanceof SettingsError);
      return error.problems.join();
    }
    return 'none';
  };
  assert.match(problem(undefined), /doesn't exist/);
  assert.match(problem('{'), /isn't valid JSON/);
  assert.match(problem('[]'), /must be a JSON object/);
  assert.match(problem('{"properties":{"a":{"$ref":"#/$defs/none"}}}'), /leads nowhere/);
  assert.equal(problem('{"title":"Another name"}'), 'none');
});
