import fs from 'fs';
// The source, because a commit has no `dist/`. An app that installs a release imports '@immediately-run/widger'.
import { needsText, readSettings, SETTINGS_PATH } from '@immediately-run/widger/src/index.ts';
import type { FileInput } from '@immediately-run/widger/src/index.ts';

const ROOT = '/app';

/** The files of this app's own repository, as `check` takes them. */
export async function readFiles(): Promise<FileInput[]> {
  const paths = await list('');
  const text = (path: string): Promise<string> => fs.promises.readFile(`${ROOT}/${path}`, 'utf8') as Promise<string>;
  const settings = readSettings(paths.includes(SETTINGS_PATH) ? await text(SETTINGS_PATH) : undefined);
  return Promise.all(paths.map(async (path) => (needsText(path, settings) ? { path, text: await text(path) } : { path })));
}

async function list(folder: string): Promise<string[]> {
  const entries = await fs.promises.readdir(`${ROOT}/${folder}`, { withFileTypes: true });
  const lists = entries
    .filter((entry) => entry.name !== '.git' && entry.name !== 'node_modules')
    .map(async (entry) => (entry.isDirectory() ? list(`${folder}${entry.name}/`) : [`${folder}${entry.name}`]));
  return (await Promise.all(lists)).flat();
}
