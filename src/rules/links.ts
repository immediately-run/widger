// The rules about links and path fields ([WID-5](../../tickets/WID-5.md)).
import { referencesOf, resolve } from '../links.ts';
import { sectionsOf } from '../markdown.ts';
import { exists, markdownAt } from '../repository.ts';
import type { KnowledgeBase, Repository } from '../repository.ts';
import type { Rule } from './rule.ts';

export const linkBroken: Rule = {
  name: 'link-broken',
  severity: 'error',
  check({ repository, bases, report }) {
    for (const base of bases) {
      for (const file of base.markdown) {
        for (const { url, target, line } of referencesOf(file, base)) {
          if (target.kind === 'outside') report(base, { path: file.path, line }, `Correct "${url}", which leaves the repository`);
          else if (target.kind === 'path' && !exists(repository, target.path)) {
            report(base, { path: file.path, line }, `Correct "${url}". There is no file ${target.path}${hint(repository, base, file.path, url, target.path)}`);
          }
        }
      }
    }
  },
};

/** What was probably meant. */
function hint(repository: Repository, base: KnowledgeBase, from: string, url: string, path: string): string {
  const lower = path.toLowerCase();
  const otherCase = [...repository.files.keys()].find((file) => file.toLowerCase() === lower);
  if (otherCase !== undefined) return `, but there is ${otherCase}, which differs in case`;
  for (const extension of ['.md', '.mdx']) if (repository.files.has(path + extension)) return `, but there is ${path}${extension}`;
  const fromRoot = url.startsWith('/') && base.path !== '' ? resolve(url, from, '') : undefined;
  if (fromRoot?.kind === 'path' && exists(repository, fromRoot.path)) return `. A leading "/" stands for the knowledge base's folder, ${base.path}, and not for the repository's`;
  return '';
}

export const linkSection: Rule = {
  name: 'link-section',
  severity: 'warning',
  check({ repository, bases, report }) {
    for (const base of bases) {
      for (const file of base.markdown) {
        for (const { target, line } of referencesOf(file, base)) {
          if (target.kind !== 'path' || target.section === undefined) continue;
          const page = markdownAt(repository, target.path);
          if (page && !sectionsOf(page).has(target.section)) report(base, { path: file.path, line }, `Correct "#${target.section}". ${page.path} has no such section`);
        }
      }
    }
  },
};

export const pageUnlisted: Rule = {
  name: 'page-unlisted',
  severity: 'warning',
  check({ bases, report }) {
    for (const base of bases) {
      const listed = new Set<string>();
      for (const index of base.markdown.filter((file) => file.kind === 'index')) {
        for (const { target } of referencesOf(index, base)) if (target.kind === 'path') listed.add(target.path);
      }
      for (const page of base.pages) if (!listed.has(page.path)) report(base, { path: page.path }, "Link to this page from one of the knowledge base's index.md files");
    }
  },
};
