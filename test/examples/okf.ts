// Examples for the rules about OKF and page types.
import { page, ROOT_INDEX, withFrontmatter } from '../helpers.ts';
import type { RuleExamples } from '../helpers.ts';

const typed = (schema: object): Record<string, string> => ({
  'index.md': ROOT_INDEX,
  'schemas/lesson.json': JSON.stringify(schema),
  '.widger/config.json': JSON.stringify({ types: { Lesson: 'schemas/lesson.json' }, rules: { 'type-missing': 'off' } }),
});

export const okfExamples: Record<string, RuleExamples> = {
  'frontmatter-invalid': {
    passes: [
      { name: 'valid YAML, and no frontmatter at all', files: { 'index.md': ROOT_INDEX, 'a.md': page(), 'b.md': '# B\n', 'log.md': '# Log\n' } },
    ],
    reported: [
      { name: 'a key written twice', files: { 'index.md': ROOT_INDEX, 'a.md': withFrontmatter('type: Note', 'type: Lesson') }, reports: ['a.md:3'] },
      { name: 'YAML that does not parse', files: { 'index.md': ROOT_INDEX, 'a.mdx': withFrontmatter('type: Note', 'title: "open') }, reports: ['a.mdx:3'] },
      { name: 'a list in place of keys', files: { 'index.md': ROOT_INDEX, 'log.md': withFrontmatter('- a', '- b') }, reports: ['log.md:2'] },
      {
        name: 'the root index.md, which must not hide the knowledge base',
        files: { 'kb/index.md': withFrontmatter('okf_version: "0.3"', 'title: One', 'title: Two') },
        reports: ['kb/index.md:4'],
      },
    ],
  },
  'okf-version': {
    passes: [
      { name: 'quoted and unquoted', files: { 'a/index.md': ROOT_INDEX, 'b/index.md': withFrontmatter('okf_version: 0.3') } },
      { name: 'a listed folder that names no version', files: { '.widger/config.json': '{"bases":[{"path":"kb"}]}', 'kb/index.md': '# Contents\n' } },
    ],
    reported: [
      { name: 'an older version', files: { 'kb/index.md': withFrontmatter('title: Ours', 'okf_version: "0.2"') }, reports: ['kb/index.md:3'] },
      { name: 'something else', files: { 'index.md': withFrontmatter('okf_version: latest') }, reports: ['index.md:2'] },
    ],
  },
  'type-missing': {
    passes: [
      {
        name: 'pages, reserved names, home.mdx and names that start with _',
        files: { 'index.md': ROOT_INDEX, 'a.md': page(), 'log.md': '# Log\n', 'home.mdx': '# Home\n', '_layout.mdx': 'x\n', 'deep/index.mdx': 'x\n' },
      },
      { name: 'broken frontmatter, which another rule reports', files: { 'index.md': ROOT_INDEX, 'a.md': withFrontmatter('a: 1', 'a: 2') } },
    ],
    reported: [
      { name: 'no type, or an empty one', files: { 'index.md': ROOT_INDEX, 'a.md': '# A\n', 'b.mdx': withFrontmatter('title: B', 'type: ""'), 'home.md': '# Home\n' }, reports: ['a.md:1', 'b.mdx:3', 'home.md:1'] },
    ],
  },
  'type-schema': {
    passes: [
      {
        name: 'a page that satisfies its schema, and a type without one',
        files: { ...typed({ type: 'object', required: ['title'] }), 'a.md': withFrontmatter('type: Lesson', 'title: A'), 'b.md': page() },
      },
      {
        name: "OKF's own fields and the ID, where a schema allows no other fields",
        files: { ...typed({ additionalProperties: false, properties: { source: {} } }), 'a.md': withFrontmatter('type: Lesson', 'title: A', 'x-widger-id: k7m2p9xq4t', 'source: b') },
      },
      {
        name: 'a nested ID, where a schema allows no other fields',
        files: {
          'index.md': ROOT_INDEX,
          's.json': '{"additionalProperties":false}',
          '.widger/config.json': '{"idKey":"x-example.id","types":{"Lesson":"s.json"}}',
          'a.md': withFrontmatter('type: Lesson', 'x-example:', '  id: k7m2p9xq4t'),
        },
      },
    ],
    reported: [
      {
        name: 'a missing field, a wrong value, a wrong item in a list and an unknown field',
        files: {
          ...typed({ required: ['owner'], properties: { owner: { type: 'string' }, size: { enum: ['s', 'm'] }, parts: { items: { type: 'string' } } }, additionalProperties: false }),
          'a.md': withFrontmatter('type: Lesson', 'size: xl'),
          'b.mdx': withFrontmatter('type: Lesson', 'owner: me', 'parts:', '  - one', '  - 2', 'colour: red'),
        },
        reports: ['a.md:1', 'a.md:3', 'b.mdx:6', 'b.mdx:7'],
      },
    ],
  },
  'path-case': {
    passes: [{ name: 'different names', files: { 'index.md': ROOT_INDEX, 'a.md': page(), 'deep/a.md': page() } }],
    reported: [
      { name: 'names and folders that differ in case', files: { 'index.md': ROOT_INDEX, 'Deep/a.md': page(), 'deep/a.md': page(), 'x.png': null, 'X.png': null }, reports: ['deep/a.md', 'x.png'] },
    ],
  },
};
