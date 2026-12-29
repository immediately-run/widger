// The rules about page IDs ([WID-4](../../tickets/WID-4.md)).
import { isInside } from '../files.ts';
import { idsOf, readId, sameId } from '../ids.ts';
import { at } from './rule.ts';
import type { Rule } from './rule.ts';

export const idMissing: Rule = {
  name: 'id-missing',
  severity: 'warning',
  check({ repository, bases, report }) {
    const { idKey } = repository.settings;
    for (const base of bases) {
      for (const page of base.pages) {
        if (readId(page, idKey).state === 'missing') report(base, at(page, ...idKey.split('.')), 'Add an ID to this page. widger check --fix does it');
      }
    }
  },
};

export const idInvalid: Rule = {
  name: 'id-invalid',
  severity: 'error',
  check({ repository, bases, report }) {
    const { idKey } = repository.settings;
    for (const base of bases) {
      for (const page of base.pages) {
        const own = readId(page, idKey);
        if (own.state !== 'invalid') continue;
        report(
          base,
          at(page, ...idKey.split('.')),
          `Correct the ID ${JSON.stringify(own.value)}. It has to be on one line, with 1 to 128 letters, digits, ".", "_" or "-", and start with a letter or digit. For a new one, delete the line and run widger check --fix`,
        );
      }
    }
  },
};

export const idDuplicate: Rule = {
  name: 'id-duplicate',
  severity: 'error',
  check({ repository, bases, report }) {
    const { idKey } = repository.settings;
    const ids = idsOf(repository);
    for (const base of bases) {
      for (const page of base.pages) {
        const own = readId(page, idKey);
        if (own.state !== 'valid') continue;
        const others = ids.get(sameId(own.id))!.filter((other) => other.path !== page.path).map((other) => other.path);
        if (others.length > 0) {
          report(base, at(page, ...idKey.split('.')), `Give the copy a new ID: ${others.join(' and ')} also ${others.length === 1 ? 'has' : 'have'} "${own.id}". Delete this line in the copy and run widger check --fix`);
        }
      }
    }
  },
};

export const idRemoved: Rule = {
  name: 'id-removed',
  severity: 'error',
  check({ repository, baseIds, report }) {
    const ids = idsOf(repository);
    const inner = [...repository.bases].sort((a, b) => b.path.length - a.path.length);
    for (const { id, path } of baseIds ?? []) {
      if (ids.has(sameId(id))) continue;
      const base = inner.find((candidate) => isInside(path, candidate.path));
      report(base, { path }, `Put back the ID "${id}", which this page had on the base branch. A page that is no longer needed stays, with its ID and "status: deprecated"`);
    }
  },
};
