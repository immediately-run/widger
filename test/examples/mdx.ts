// Examples for the rules about MDX, components and PageLink.
import { page, ROOT_INDEX, withFrontmatter } from '../helpers.ts';
import type { RuleExamples } from '../helpers.ts';

/** A page whose text starts on line 7. */
const text = (...lines: string[]): string => `${page()}\n${lines.join('\n')}\n`;
const withId = (id: string): string => withFrontmatter('type: Note', `x-widger-id: ${id}`);

const COMMIT = '4f1c0c1b7d0e5a2f9b8c7d6e5f4a3b2c1d0e9f8a';
const library = (commit = COMMIT): string => JSON.stringify({ libraries: { core: `github:example/wiki-parts#${commit}` } }, null, 2);
const description = JSON.stringify({ schemaVersion: 1, components: { Chart: { props: { title: 'string', kind: "'bar'|'line'?", size: 'number?', wide: 'boolean?', page: 'page-id?', items: 'string[]?', children: 'node?' } } } });
const viewer = {
  'index.md': ROOT_INDEX,
  '.widger/config.json': '{"components":["viewer.json"]}',
  'viewer.json': JSON.stringify({ components: { Note: { props: { children: 'node' } }, Free: {}, 'Free.Part': { props: {} } } }),
};
const withLibrary = { ...viewer, 'immediately.run.json': library(), [`.widger/libraries/core@${COMMIT}.json`]: description };

const content = [
  '**Text**, [a link](#text) and a footnote.[^1]',
  '',
  '| a | b |',
  '|---|---|',
  '| 1 | `{code}` |',
  '',
  '<Note kind="tip" open>Text</Note>',
  '',
  'An important line, and \\{ braces \\}.',
  '',
  '```js',
  'import a from "a"',
  '```',
  '',
  '[^1]: Here.',
];
const breaks = ['import a from "a"', '', 'export const a = 1', '', '{/* a comment */}', '', 'Text {value} <Note kind={1} {...more} />'];

export const mdxExamples: Record<string, RuleExamples> = {
  'mdx-invalid': {
    passes: [
      { name: 'Markdown and component tags', files: { 'index.md': ROOT_INDEX, 'a.mdx': text(...content) } },
      { name: 'files that are not .mdx pages', files: { 'index.md': ROOT_INDEX, 'a.md': text(...breaks), '_layout.mdx': '{children}\n' } },
    ],
    reported: [
      { name: 'code of every kind', files: { 'index.md': ROOT_INDEX, 'a.mdx': text(...breaks) }, reports: ['a.mdx:7', 'a.mdx:9', 'a.mdx:11', 'a.mdx:13', 'a.mdx:13', 'a.mdx:13'] },
      { name: 'MDX that does not parse', files: { 'index.md': ROOT_INDEX, 'a.mdx': text('Fine.', '', 'a <br> b'), 'b.mdx': text('<!-- no -->') }, reports: ['a.mdx:9', 'b.mdx:7'] },
    ],
  },
  'mdx-not-ready': {
    passes: [{ name: 'a page that works as MDX too', files: { 'index.md': ROOT_INDEX, 'a.md': text(...content), 'b.mdx': text('{a}') } }],
    reported: [
      {
        name: 'the usual causes',
        files: { 'index.md': ROOT_INDEX, 'a.md': text('', '<!-- a -->'), 'b.md': text('<https://example.com>'), 'c.md': text('a<br>b'), 'd.md': text('a { b'), 'e.md': text('Set {name} first.') },
        reports: ['a.md:8', 'b.md:7', 'c.md:7', 'd.md:7', 'e.md:7'],
      },
    ],
  },
  'pagelink-invalid': {
    passes: [
      {
        name: 'in a line, on its own, and over several lines',
        files: {
          'index.md': ROOT_INDEX,
          'a.mdx': text('See <PageLink id="b1">[**B**](b.md#text)</PageLink>.', '', '<PageLink id="b1">[B](b.md)</PageLink>', '', '<PageLink id="b1">', '  [![B](b.png)](/b.md)', '</PageLink>'),
          'b.md': withId('b1'),
          'b.png': null,
        },
      },
      { name: 'in a .md file, where it is only text', files: { 'index.md': ROOT_INDEX, 'a.md': text('<PageLink>x</PageLink>') } },
    ],
    reported: [
      {
        name: 'the wrong attributes, and anything but one link inside',
        files: {
          'index.md': ROOT_INDEX,
          'a.mdx': text(
            '<PageLink>[B](b.md)</PageLink>',
            'and <PageLink id="b1" title="B">[B](b.md)</PageLink>',
            'and <PageLink id={b}>[B](b.md)</PageLink>',
            'and <PageLink id="b1" />',
            'and <PageLink id="b1">B</PageLink>',
            'and <PageLink id="b1">[B](b.md), [B](b.md)</PageLink>',
            'and <PageLink id="b1">[B][b]</PageLink>',
            '',
            '[b]: b.md',
          ),
          'b.md': withId('b1'),
        },
        reports: ['a.mdx:7', 'a.mdx:8', 'a.mdx:9', 'a.mdx:10', 'a.mdx:11', 'a.mdx:12', 'a.mdx:13'],
      },
      {
        name: 'an ID that no page has, or only one in another knowledge base',
        files: { 'index.md': ROOT_INDEX, 'a.mdx': text('<PageLink id="no">[B](b.md)</PageLink>', '', '<PageLink id="c1">[C](kb/c.md)</PageLink>'), 'b.md': withId('b1'), 'kb/index.md': ROOT_INDEX, 'kb/c.md': withId('c1') },
        reports: ['a.mdx:7', 'a.mdx:9'],
      },
    ],
  },
  'pagelink-stale': {
    passes: [{ name: 'a path that is right', files: { 'index.md': ROOT_INDEX, 'deep/a.mdx': text('<PageLink id="b1">[B](../b.md)</PageLink> <PageLink id="b1">[B](/b.md#x)</PageLink>'), 'b.md': withId('b1') } }],
    reported: [
      {
        name: 'a path to nothing, to another page and to a URL',
        files: { 'index.md': ROOT_INDEX, 'a.mdx': text('<PageLink id="b1">[B](old.md)</PageLink>', '', '<PageLink id="b1">[B](a.mdx)</PageLink>', '', '<PageLink id="b1">[B](https://example.com)</PageLink>'), 'b.md': withId('b1') },
        reports: ['a.mdx:7', 'a.mdx:9', 'a.mdx:11'],
      },
    ],
  },
  'library-undescribed': {
    passes: [
      { name: 'a copy for the pinned commit', files: withLibrary },
      { name: 'no libraries', files: { ...viewer, 'immediately.run.json': '{"kind":"wiki"}' } },
    ],
    reported: [
      { name: 'a copy for another commit only', files: { ...withLibrary, 'immediately.run.json': library('0'.repeat(40)) }, reports: ['immediately.run.json:3'] },
      { name: 'a copy that can not be read', files: { ...withLibrary, [`.widger/libraries/core@${COMMIT}.json`]: '404: Not Found' }, reports: ['immediately.run.json:3'] },
      {
        name: 'a branch in place of a commit, and a name that is not one',
        files: { 'kb/index.md': ROOT_INDEX, 'kb/immediately.run.json': JSON.stringify({ libraries: { a: 'github:example/parts#main', '$(b)': `github:example/parts#${COMMIT}` } }, null, 1) },
        reports: ['kb/immediately.run.json:3', 'kb/immediately.run.json:4'],
      },
    ],
  },
  'component-unknown': {
    passes: [
      { name: "the viewer's, a library's, PageLink and HTML", files: { ...withLibrary, 'a.mdx': text('<Note>x</Note> <Free.Part /> <Chart title="x" /> <PageLink id="x">[a](a.mdx)</PageLink> <em>x</em> <>x</>') } },
      { name: 'any name, when no file describes the viewer', files: { 'index.md': ROOT_INDEX, 'a.mdx': text('<Whatever />') } },
      { name: 'any name, while a library is not described', files: { ...viewer, 'immediately.run.json': library(), 'a.mdx': text('<Whatever />') } },
    ],
    reported: [{ name: 'a name that nobody has', files: { ...withLibrary, 'a.mdx': text('<Nope />', '', 'a <chart2 /> <Free.Other />'), '_layout.mdx': '<Outlet />\n' }, reports: ['_layout.mdx:1', 'a.mdx:7', 'a.mdx:9'] }],
  },
  'component-props': {
    passes: [
      {
        name: 'values that fit',
        files: { ...withLibrary, 'b.md': withId('b1'), 'a.mdx': text('<Chart title="" kind="bar" size="1.5" wide page="B1" items="a, b">x</Chart>', '', '<Chart title="x" wide="false" />', '', '<Free any="thing">x</Free> <Note>x</Note>') },
      },
    ],
    reported: [
      {
        name: 'missing, unknown and wrong ones',
        files: {
          ...withLibrary,
          'a.mdx': text('<Chart />', '', '<Chart title="x" colour="red" />', '', '<Chart title="x" kind="pie" />', '', '<Chart title="x" size="big" />', '', '<Chart title />', '', '<Chart title="x" page="no" />', '', '<Note />', '', '<Free.Part>x</Free.Part>', '', '<Chart title="x" wide="yes" size />'),
        },
        reports: ['a.mdx:7', 'a.mdx:9', 'a.mdx:11', 'a.mdx:13', 'a.mdx:15', 'a.mdx:17', 'a.mdx:19', 'a.mdx:21', 'a.mdx:23', 'a.mdx:23'],
      },
    ],
  },
};
