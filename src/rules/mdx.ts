// The rules about MDX, components and PageLink ([WID-6](../../tickets/WID-6.md)).
import { componentsOf, fits, isOptional, markerPath } from '../components.ts';
import type { Properties } from '../components.ts';
import { idsOf, sameId } from '../ids.ts';
import type { PageId } from '../ids.ts';
import { mdxProblems, pageLinksOf, pageWithId, tagsOf } from '../mdx.ts';
import type { Tag } from '../mdx.ts';
import type { KnowledgeBase } from '../repository.ts';
import type { Rule } from './rule.ts';

/** R-WID-13 for one format: an error in `.mdx`, and advice in `.md`. */
const contentRule = (name: string, severity: Rule['severity'], format: 'md' | 'mdx', advice: (problem: string) => string): Rule => ({
  name,
  severity,
  check({ bases, report }) {
    for (const base of bases) {
      for (const page of base.pages.filter((candidate) => candidate.format === format)) {
        for (const { message, line } of mdxProblems(page)) report(base, { path: page.path, line }, advice(message));
      }
    }
  },
});

export const mdxInvalid = contentRule('mdx-invalid', 'error', 'mdx', (problem) => `Use only Markdown and component tags with plain attributes. This ${problem}`);
export const mdxNotReady = contentRule('mdx-not-ready', 'warning', 'md', (problem) => `Rewrite this, or Grove can't show the page as it is. It ${problem}`);

export const libraryUndescribed: Rule = {
  name: 'library-undescribed',
  severity: 'error',
  check({ repository, bases, report }) {
    for (const base of bases) {
      for (const { name, problem } of componentsOf(repository, base).libraries) {
        if (problem === undefined) continue;
        const path = markerPath(base);
        const lines = String(repository.files.get(path)).split('\n');
        const line = lines.findIndex((text) => text.includes(`${JSON.stringify(name)}`) && /github|:/.test(text)) + 1;
        report(base, line > 0 ? { path, line } : { path }, problem);
      }
    }
  },
};

export const componentUnknown: Rule = {
  name: 'component-unknown',
  severity: 'error',
  check({ repository, bases, report }) {
    for (const base of bases) {
      const { known, complete } = componentsOf(repository, base);
      if (!complete) continue;
      for (const file of base.markdown) {
        for (const { tag, line } of tagsOf(file)) {
          if (!known.has(tag.name!)) report(base, { path: file.path, line }, `Correct <${tag.name}>. No description file of the viewer or its libraries has a component with that name`);
        }
      }
    }
  },
};

export const componentProps: Rule = {
  name: 'component-props',
  severity: 'error',
  check({ repository, bases, report }) {
    const ids = idsOf(repository);
    for (const base of bases) {
      const { known } = componentsOf(repository, base);
      for (const file of base.markdown) {
        for (const { tag, line } of tagsOf(file)) {
          const properties = known.get(tag.name!);
          // PageLink has rules of its own, which say more.
          if (!properties || tag.name === 'PageLink') continue;
          for (const message of propertyProblems(tag, properties, ids, base)) report(base, { path: file.path, line }, message);
        }
      }
    }
  },
};

function propertyProblems(tag: Tag, properties: Properties, ids: ReadonlyMap<string, readonly PageId[]>, base: KnowledgeBase): string[] {
  const problems: string[] = [];
  const given = new Set<string>();
  if (tag.children.length > 0) given.add('children');
  for (const attribute of tag.attributes) {
    // An expression could give any property. `mdx-invalid` reports it.
    if (attribute.type === 'mdxJsxExpressionAttribute') return [];
    const { name, value } = attribute;
    given.add(name);
    const type = Object.hasOwn(properties, name) ? properties[name]! : undefined;
    if (type === undefined) problems.push(`Remove ${name} from <${tag.name}>, which has no such property. It has ${Object.keys(properties).join(', ') || 'none'}`);
    else if (typeof value === 'object' && value !== null) continue;
    else if (!fits(type, value ?? null)) problems.push(`Correct ${name} of <${tag.name}>. It has to be ${type.replace(/\?$/, '')}, and is ${value === null || value === undefined ? 'given without a value' : `"${value}"`}`);
    else if (type.replace(/\?$/, '') === 'page-id' && pageWithId(ids, base, value!) === undefined && !hasSeveral(ids, value!)) {
      problems.push(`Correct ${name} of <${tag.name}>. No page in this knowledge base has the ID "${value}"`);
    }
  }
  const tagChildren = tag.children.length > 0 && !Object.hasOwn(properties, 'children');
  if (tagChildren) problems.push(`Write <${tag.name} /> without anything inside, because the component doesn't show it`);
  for (const [name, type] of Object.entries(properties)) {
    if (!isOptional(type) && !given.has(name)) problems.push(name === 'children' ? `Put something inside <${tag.name}>` : `Add ${name} to <${tag.name}>, which needs it`);
  }
  return problems;
}

/** An ID with several pages is `id-duplicate`'s to report. */
const hasSeveral = (ids: ReadonlyMap<string, readonly PageId[]>, id: string): boolean => (ids.get(sameId(id))?.length ?? 0) > 1;

export const pagelinkInvalid: Rule = {
  name: 'pagelink-invalid',
  severity: 'error',
  check({ repository, bases, report }) {
    const ids = idsOf(repository);
    for (const base of bases) {
      for (const file of base.markdown) {
        const { valid, invalid } = pageLinksOf(file, base);
        for (const { message, line } of invalid) report(base, { path: file.path, line }, message);
        for (const { id, line } of valid) {
          if (pageWithId(ids, base, id) !== undefined || hasSeveral(ids, id)) continue;
          const elsewhere = ids.get(sameId(id))?.[0]?.path;
          report(
            base,
            { path: file.path, line },
            elsewhere === undefined
              ? `Correct the ID "${id}", which no page has, or use an ordinary link`
              : `Use an ordinary link. The page with the ID "${id}" is ${elsewhere}, in another knowledge base`,
          );
        }
      }
    }
  },
};

export const pagelinkStale: Rule = {
  name: 'pagelink-stale',
  severity: 'error',
  check({ repository, bases, report }) {
    const ids = idsOf(repository);
    for (const base of bases) {
      for (const file of base.markdown) {
        for (const { id, target, link, line } of pageLinksOf(file, base).valid) {
          const path = pageWithId(ids, base, id);
          if (path === undefined || (target.kind === 'path' && target.path === path)) continue;
          report(base, { path: file.path, line }, `Correct the path "${link.url}". The page with the ID "${id}" is ${path}. widger check --fix does it`);
        }
      }
    }
  },
};
