// Examples for the rules about page IDs.
import { ROOT_INDEX, withFrontmatter } from '../helpers.ts';
import type { RuleExamples } from '../helpers.ts';

const withIds = (ids: Record<string, string>): Record<string, string> => ({
  'index.md': ROOT_INDEX,
  ...Object.fromEntries(Object.entries(ids).map(([path, id]) => [path, withFrontmatter('type: Note', `x-widger-id: ${id}`)])),
});
const nested = { '.widger/config.json': '{"idKey":"x-example.id"}', 'index.md': ROOT_INDEX };

export const idExamples: Record<string, RuleExamples> = {
  'id-missing': {
    passes: [
      { name: 'an ID, and an index without one', files: withIds({ 'a.md': 'k7m2p9xq4t' }) },
      { name: 'a nested ID', files: { ...nested, 'a.md': withFrontmatter('type: Note', 'x-example: { id: a1 }') } },
    ],
    reported: [
      { name: 'no ID', files: { 'index.md': ROOT_INDEX, 'a.md': withFrontmatter('type: Note') }, reports: ['a.md:1'] },
      { name: 'an ID under another key', files: { ...nested, 'a.md': withFrontmatter('type: Note', 'x-widger-id: a1', 'x-example:', '  a: 1') }, reports: ['a.md:4'] },
    ],
  },
  'id-invalid': {
    passes: [
      { name: 'existing forms', files: withIds({ 'a.md': 'adding-a-read-or-a-route', 'b.md': '"v1.2_x"', 'c.mdx': '007', 'd.md': 'x'.repeat(128) }) },
    ],
    reported: [
      {
        name: 'empty, odd characters, too long, a list and several lines',
        files: withIds({ 'a.md': '', 'b.md': 'a b', 'c.mdx': '-a', 'd.md': 'x'.repeat(129), 'e.md': '[a]', 'f.md': '|-\n  abc', 'g.md': 'true' }),
        reports: ['a.md:3', 'b.md:3', 'c.mdx:3', 'd.md:3', 'e.md:3', 'f.md:3', 'g.md:3'],
      },
    ],
  },
  'id-duplicate': {
    passes: [{ name: 'different IDs', files: withIds({ 'a.md': 'one', 'b.md': 'two', 'c.md': '7', 'd.md': '07' }) }],
    reported: [
      { name: 'a copied page', files: withIds({ 'a.md': 'one', 'b.mdx': 'one' }), reports: ['a.md:3', 'b.mdx:3'] },
      { name: 'IDs that differ only in case, in two knowledge bases', files: { ...withIds({ 'a.md': 'One', 'kb/b.md': 'one' }), 'kb/index.md': ROOT_INDEX }, reports: ['a.md:3', 'kb/b.md:3'] },
    ],
  },
  'id-removed': {
    passes: [
      { name: 'a page that was moved and renamed', files: withIds({ 'deep/new.mdx': 'one' }), baseIds: [{ id: 'one', path: 'old.md' }] },
      { name: 'nothing to compare with', files: withIds({}) },
    ],
    reported: [
      {
        name: 'a deleted page, a page without its ID, and a knowledge base that is gone',
        files: { ...withIds({ 'kb/a.md': 'other' }), 'index.md': '# Home\n', 'kb/index.md': ROOT_INDEX },
        baseIds: [{ id: 'one', path: 'kb/a.md' }, { id: 'two', path: 'kb/b.md' }, { id: 'three', path: 'old/c.md' }],
        reports: ['kb/a.md', 'kb/b.md', 'old/c.md'],
      },
    ],
  },
};
