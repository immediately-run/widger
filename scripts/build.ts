// Builds the package: one file for the library, one for the command, the types, and the licenses of what
// is inside. Everything is bundled, so installing Widger installs nothing else, and an immediately.run app
// has no other package to find ([WID-12](../tickets/WID-12.md)). Run by `npm run build`.
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { build } from 'esbuild';

const root = join(import.meta.dirname, '..');
const dist = join(root, 'dist');
rmSync(dist, { recursive: true, force: true });
execFileSync(process.execPath, [join(root, 'node_modules/typescript/bin/tsc'), '-p', 'tsconfig.build.json'], { cwd: root, stdio: 'inherit' });

const { metafile } = await build({
  absWorkingDir: root,
  entryPoints: { index: 'src/index.ts', 'cli/main': 'src/cli/main.ts' },
  outdir: 'dist',
  bundle: true,
  splitting: true,
  format: 'esm',
  target: 'es2023',
  // Not `browser` or `node`: the library's file has to work in both, so it may use neither's own modules.
  platform: 'neutral',
  mainFields: ['module', 'main'],
  // The Markdown parser has one variant that needs a page's `document`. This is the other one.
  conditions: ['worker'],
  external: ['node:*'],
  // The package service of immediately.run rewrites private names (`#name`) with functions that the app then
  // doesn't have, so an app that uses Widger wouldn't start ([WID-18](../tickets/WID-18.md)).
  supported: Object.fromEntries(['field', 'method', 'accessor', 'static-field', 'static-method', 'static-accessor', 'brand-check'].map((kind) => [`class-private-${kind}`, false])),
  chunkNames: 'shared-[hash]',
  legalComments: 'none',
  metafile: true,
  logLevel: 'warning',
});

const packages = new Set(Object.keys(metafile.inputs).flatMap((path) => /^node_modules\/((?:@[^/]+\/)?[^/]+)(?!.*node_modules\/)/.exec(path)?.[1] ?? nested(path)));
const texts = [...packages].sort().map((name) => {
  const folder = join(root, 'node_modules', name);
  const { version, license } = JSON.parse(readFileSync(join(folder, 'package.json'), 'utf8')) as { version: string; license: string };
  const files = readdirSync(folder).filter((file) => /^(licen[cs]e|notice)(\.|$)/i.test(file)).sort();
  return `## ${name} ${version} (${license})\n\n${files.map((file) => `${readFileSync(join(folder, file), 'utf8').trim()}\n`).join('\n')}`;
});
writeFileSync(join(dist, 'LICENSES.md'), `# Licenses of the packages in these files\n\n${texts.join('\n')}`);

/** A package that is installed inside another one, by its path from `node_modules`. */
function nested(path: string): string[] {
  const at = path.lastIndexOf('node_modules/');
  if (at <= 0) return [];
  const [scope, name] = path.slice(at + 'node_modules/'.length).split('/') as [string, string];
  const folder = path.slice('node_modules/'.length, at) + 'node_modules/' + (scope.startsWith('@') ? `${scope}/${name}` : scope);
  return existsSync(join(root, 'node_modules', folder)) ? [folder] : [];
}
