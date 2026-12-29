import type { FileInput } from '../src/index.ts';

/** Files from an object of path → text. `null` stands for a file that isn't text. */
export function files(texts: Record<string, string | null>): FileInput[] {
  return Object.entries(texts).map(([path, text]) => (text === null ? { path } : { path, text }));
}

export const ROOT_INDEX = '---\nokf_version: "0.3"\n---\n\n# Contents\n';

export const page = (type = 'Note'): string => `---\ntype: ${type}\n---\n\nText.\n`;
