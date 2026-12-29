// Examples for the rules about links and path fields.
import { page, ROOT_INDEX, withFrontmatter } from '../helpers.ts';
import type { RuleExamples } from '../helpers.ts';

const text = (...lines: string[]): string => `${page()}\n${lines.join('\n')}\n`;
/** The line in the file of the first line passed to `text`. */
const FIRST = 7;

export const linkExamples: Record<string, RuleExamples> = {
  'link-broken': {
    passes: [
      {
        name: 'every form of link to a file that exists',
        files: {
          'kb/index.md': ROOT_INDEX,
          'kb/deep/a.md': text(
            '[up](../b.md), [root](/b.md), [same folder](c.mdx#part), [this page](#text), [folder](../deep/), [the root](/)',
            '![image](../my%20picture.png "Title") and [<angle>](<../my picture.png>) and [query](../b.md?raw=1)',
            '[reference][ref], [outside the knowledge base](../../src/main.ts), [web](https://example.com/x.md), [mail](mailto:a@example.com), [//](//example.com)',
            '',
            '[ref]: ../b.md "Title"',
          ),
          'kb/deep/c.mdx': page(),
          'kb/b.md': page(),
          'kb/my picture.png': null,
          'src/main.ts': null,
        },
      },
      {
        name: 'links in code and in comments',
        files: {
          'index.md': ROOT_INDEX,
          'a.md': text('`[a](no.md)`', '', '```md', '[b](no.md)', '```', '', '    [c](no.md)', '', '<!-- [d](no.md) -->', '', '\\[e](no.md)'),
          'b.mdx': text('`[a](no.md)`', '', '~~~md', '[b](no.md)', '~~~', '', '{/* [c](no.md) */}'),
        },
      },
      {
        name: 'path fields: files, URLs and a source that is described',
        files: {
          'index.md': ROOT_INDEX,
          'a.md': withFrontmatter('type: Note', 'resource: https://example.com', 'superseded_by: b.md#text', 'sources:', '  - resource: all queries in project X', '  - resource: warehouse.sales', '  - resource: /b.md', '  - resource: b.md'),
          'b.md': page(),
          'log.md': withFrontmatter('resource: not a page, so not a path field'),
        },
      },
    ],
    reported: [
      {
        name: 'every form of link to a file that does not exist',
        files: {
          'kb/index.md': `${ROOT_INDEX}\n[gone](gone.md)\n`,
          'kb/a.md': text('[a](no.md)', '![b](no.png)', '[c][ref]', '[d](/src/main.ts)', '[e](../../../etc/passwd)', '[f](A.md)', '[g](a)', '[![h](no.png)](a.md)', '', '[ref]: no.md'),
          'kb/b.mdx': text('<Note>', '', '[a](no.md)', '', '</Note>'),
          'src/main.ts': null,
        },
        reports: ['kb/a.md:7', 'kb/a.md:8', 'kb/a.md:10', 'kb/a.md:11', 'kb/a.md:12', 'kb/a.md:13', 'kb/a.md:14', `kb/a.md:${FIRST + 9}`, 'kb/b.mdx:9', 'kb/index.md:7'],
      },
      {
        name: 'path fields, also the ones that the settings add',
        files: {
          '.widger/config.json': '{"pathFields":["x-example.editions[].file"]}',
          'index.md': ROOT_INDEX,
          'a.md': withFrontmatter('type: Note', 'resource: no.pdf', 'sources:', '  - id: one', '    resource: ./no', '  - { id: two, resource: refs/no.md }', 'x-example:', '  editions:', '    - file: no.epub'),
        },
        reports: ['a.md:3', 'a.md:6', 'a.md:7', 'a.md:10'],
      },
    ],
  },
  'link-section': {
    passes: [
      {
        name: "Grove's names, GitHub's names, HTML anchors and repeated headings",
        files: {
          'index.md': ROOT_INDEX,
          'a.md': text(
            '[1](b.mdx#sec-8-9) [2](b.mdx#89-powerbox--more) [3](b.mdx#89-powerbox-more) [4](b.mdx#%C3%A4gare) [5](b.mdx#gare) [6](b.mdx#why) [7](b.mdx#why-1)',
            '[8](b.mdx#here) [9](c.md#old) [10](b.mdx) [11](b.mdx#) [12](#own) [13](main.ts#L10) [14](no.md#x)',
            '',
            '## Own',
          ),
          'b.mdx': text('## 8.9 Powerbox & more', '', '## Ägare', '', '## Why', '', '### Why', '', '<Note id="here">x</Note>'),
          'c.md': text('<a name="old"></a>'),
          'main.ts': null,
        },
      },
    ],
    reported: [
      {
        name: 'a section that is not there, in links and path fields',
        files: {
          'index.md': ROOT_INDEX,
          'a.md': `${withFrontmatter('type: Note', 'superseded_by: b.md#no')}\n[a](b.md#Text) [b](#no)\n\n[c](/README.md#install)\n`,
          'b.md': text('## Text'),
          'README.md': '# Hello\n',
        },
        reports: ['a.md:3', 'a.md:8', 'a.md:8', 'a.md:10'],
      },
    ],
  },
  'page-unlisted': {
    passes: [
      {
        name: 'pages that the root index or another one links to',
        files: { 'index.md': `${ROOT_INDEX}\n[a](a.md) [deep](deep/)\n`, 'a.md': page(), 'deep/index.md': '- [B][b]\n\n[b]: /deep/b.mdx#part\n', 'deep/b.mdx': page(), 'README.md': 'x\n' },
      },
    ],
    reported: [
      {
        name: 'pages that only another page, or another knowledge base, links to',
        files: { 'index.md': `${ROOT_INDEX}\n[b](kb/b.md)\n`, 'a.md': text('[c](c.md)'), 'c.md': page(), 'kb/index.md': ROOT_INDEX, 'kb/b.md': page() },
        reports: ['a.md', 'c.md', 'kb/b.md'],
      },
    ],
  },
};
