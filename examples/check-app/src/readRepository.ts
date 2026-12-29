import fs from 'fs';
import { needsText, readSettings, SETTINGS_PATH } from '@immediately-run/widger';
import type { FileInput } from '@immediately-run/widger';

/** The files in a folder and the folders in it, as Widger's functions take them. */
export async function readRepository(root: string): Promise<FileInput[]> {
  const paths = await list(root, '');
  const text = (path: string): Promise<string> => fs.promises.readFile(`${root}/${path}`, 'utf8') as Promise<string>;
  const settings = readSettings(paths.includes(SETTINGS_PATH) ? await text(SETTINGS_PATH) : undefined);
  return Promise.all(paths.map(async (path) => (needsText(path, settings) ? { path, text: await text(path) } : { path })));
}

async function list(root: string, folder: string): Promise<string[]> {
  const entries = await fs.promises.readdir(`${root}/${folder}`, { withFileTypes: true });
  const lists = entries
    .filter((entry) => entry.name !== '.git' && entry.name !== 'node_modules')
    .map(async (entry) => (entry.isDirectory() ? list(root, `${folder}${entry.name}/`) : [`${folder}${entry.name}`]));
  return (await Promise.all(lists)).flat();
}
