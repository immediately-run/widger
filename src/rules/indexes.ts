// The rule about generated index files ([WID-9](../../tickets/WID-9.md)).
import { staleIndexes } from '../indexes.ts';
import type { Rule } from './rule.ts';

export const indexStale: Rule = {
  name: 'index-stale',
  severity: 'error',
  check({ repository, bases, report }) {
    for (const base of bases) {
      if (base.settings.index !== 'generated') continue;
      const { changes, removed } = staleIndexes(repository, base);
      for (const { path } of changes) report(base, { path }, repository.files.has(path) ? 'Run widger index. This index is out of date' : 'Run widger index. This folder has no index');
      for (const path of removed) report(base, { path }, 'Run widger index. This folder has nothing in it but an index');
    }
  },
};
