import fs from 'fs';
import type { MoveResult } from '@immediately-run/widger';

/** Write what `move` worked out: first the renames, then the new texts. */
export async function writeMove(root: string, { moves, changes }: MoveResult): Promise<void> {
  for (const { from, to } of moves) {
    await makeFolderOf(`${root}/${to}`);
    await fs.promises.rename(`${root}/${from}`, `${root}/${to}`);
  }
  for (const { path, text } of changes) {
    await makeFolderOf(`${root}/${path}`);
    await fs.promises.writeFile(`${root}/${path}`, text);
  }
}

/** Copy files to a folder that the app may change. */
export async function copyFiles(from: string, to: string, paths: readonly string[]): Promise<void> {
  for (const path of paths) {
    await makeFolderOf(`${to}/${path}`);
    await fs.promises.writeFile(`${to}/${path}`, await fs.promises.readFile(`${from}/${path}`));
  }
}

const makeFolderOf = (path: string): Promise<unknown> => fs.promises.mkdir(path.slice(0, path.lastIndexOf('/')), { recursive: true });
