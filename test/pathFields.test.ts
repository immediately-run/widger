import assert from 'node:assert/strict';
import { test } from 'node:test';
import { pathFieldValues } from '../src/index.ts';

test("finds the values in OKF's path fields and in the extra ones", () => {
  const frontmatter = {
    type: 'Note',
    resource: 'https://example.com/a',
    sources: [{ id: 'one', resource: 'refs/one.md' }, { id: 'two' }, { resource: '/three.md' }],
    computation: 'run.sql',
    executor: { resource: 'run.md' },
    attester: { resource: 'check.py' },
    superseded_by: 'new.md',
    'x-example': { editions: [{ resource: 'one.epub' }, { resource: '' }], cover: 'cover.png' },
  };
  assert.deepEqual(
    pathFieldValues(frontmatter, ['x-example.editions[].resource', 'x-example.cover', 'resource']).map(({ field, value }) => [field, value]),
    [
      ['resource', 'https://example.com/a'],
      ['sources[0].resource', 'refs/one.md'],
      ['sources[2].resource', '/three.md'],
      ['computation', 'run.sql'],
      ['executor.resource', 'run.md'],
      ['attester.resource', 'check.py'],
      ['superseded_by', 'new.md'],
      ['x-example.editions[0].resource', 'one.epub'],
      ['x-example.cover', 'cover.png'],
    ],
  );
  assert.deepEqual(pathFieldValues(frontmatter)[1]?.keys, ['sources', 0, 'resource']);
});

test('skips values of another shape', () => {
  assert.deepEqual(pathFieldValues({ resource: 3, sources: 'text', executor: ['a'], attester: null, superseded_by: ['b.md'] }), []);
  assert.deepEqual(pathFieldValues({}, ['constructor.name']), []);
});
