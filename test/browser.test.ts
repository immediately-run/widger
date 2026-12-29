import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';
import { build } from 'esbuild';
import type { BuildOptions } from 'esbuild';
import { ROOT_INDEX, page } from './helpers.ts';

const root = fileURLToPath(new URL('../', import.meta.url));
// With `platform: browser`, esbuild refuses to resolve Node's own modules.
const bundle = (stdin: BuildOptions['stdin'] & object) =>
  build({ stdin: { resolveDir: root, loader: 'ts', ...stdin }, bundle: true, write: false, platform: 'browser', format: 'iife', globalName: 'widger', logLevel: 'silent' });

test('bundles for the browser with no Node module, and runs without Node', async () => {
  const { outputFiles } = await bundle({ contents: "export * from './src/index.ts';" });
  // A new context has only the language itself: no process, Buffer or require. URL is a browser's own.
  const files = [{ path: 'kb/index.md', text: ROOT_INDEX }, { path: 'kb/a.mdx', text: page() }];
  const found = runInNewContext(`${outputFiles![0]!.text}; JSON.stringify(widger.readRepository(${JSON.stringify(files)}).bases[0].pages.map((p) => p.path))`, { URL });
  assert.equal(found, '["kb/a.mdx"]');
});

test('that check fails for code that uses a Node module', async () => {
  await assert.rejects(bundle({ contents: "import { readFileSync } from 'node:fs'; export const read = readFileSync;" }), /node:fs/);
});

test('only src/okforest.ts imports OKForest', () => {
  const importers = readdirSync(`${root}src`, { encoding: 'utf8', recursive: true }).filter((name) => name.endsWith('.ts')).filter((name) => /from '@okforest/.test(readFileSync(`${root}src/${name}`, 'utf8')));
  assert.deepEqual(importers, ['okforest.ts']);
});
