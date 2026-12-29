// Examples for the rule about generated index files.
import { ROOT_INDEX, withFrontmatter } from '../helpers.ts';
import type { RuleExamples } from '../helpers.ts';

const settings = { '.widger/config.json': '{"bases":[{"path":"kb","index":"generated"},{"path":"by-hand"}]}', 'by-hand/index.md': '# Ours\n', 'by-hand/a.md': withFrontmatter('type: Note', 'x-widger-id: h1') };
const pages = { 'kb/a.md': withFrontmatter('type: Note', 'title: A', 'x-widger-id: a1'), 'kb/deep/b.md': withFrontmatter('type: Note', 'description: About B.', 'x-widger-id: b1') };
const root = `${ROOT_INDEX.replace('\n# Contents\n', '')}\n# Note\n\n* [A](a.md)\n\n# Subdirectories\n\n* [deep](deep/index.md)\n`;
const deep = '# Note\n\n* [b](b.md) - About B.\n';

export const indexExamples: Record<string, RuleExamples> = {
  'index-stale': {
    passes: [{ name: 'indexes that are up to date, and one that is written by hand', files: { ...settings, ...pages, 'kb/index.md': root, 'kb/deep/index.md': deep } }],
    reported: [
      { name: 'a folder without an index', files: { ...settings, ...pages, 'kb/index.md': root }, reports: ['kb/deep/index.md'] },
      { name: 'an old description', files: { ...settings, ...pages, 'kb/index.md': root, 'kb/deep/index.md': deep.replace('About', 'On') }, reports: ['kb/deep/index.md'] },
      { name: 'a folder with nothing left in it', files: { ...settings, 'kb/a.md': pages['kb/a.md'], 'kb/index.md': root.slice(0, root.indexOf('\n# Sub')), 'kb/deep/index.md': deep.replace('b.md', '../a.md') }, reports: ['kb/deep/index.md'] },
    ],
  },
};
