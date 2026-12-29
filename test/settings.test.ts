import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readSettings, SettingsError } from '../src/index.ts';

const problemsOf = (settings: unknown): readonly string[] => {
  try {
    readSettings(typeof settings === 'string' ? settings : JSON.stringify(settings));
  } catch (error) {
    assert.ok(error instanceof SettingsError);
    return error.problems;
  }
  return [];
};

test('every setting has a default', () => {
  assert.deepEqual(readSettings(undefined), {
    spec: '1.0',
    idKey: 'x-widger-id',
    bases: undefined,
    exclude: [],
    pathFields: [],
    types: {},
    components: [],
    index: 'manual',
    rules: {},
  });
  assert.deepEqual(readSettings('{}'), readSettings(undefined));
});

test('a knowledge base inherits what it does not set, and adds to the rules', () => {
  const settings = readSettings(JSON.stringify({
    idKey: 'x-example.id',
    types: { Note: 'types/note.json' },
    pathFields: ['x-example.editions[].resource'],
    rules: { 'id-missing': 'error', 'path-case': 'off' },
    bases: [{ path: 'a' }, { path: 'b', types: { Source: './types/source.json' }, index: 'generated', rules: { 'path-case': 'warning' } }],
  }));
  const [a, b] = settings.bases!;
  assert.deepEqual(a, {
    path: 'a',
    exclude: [],
    pathFields: ['x-example.editions[].resource'],
    types: { Note: 'types/note.json' },
    components: [],
    index: 'manual',
    rules: { 'id-missing': 'error', 'path-case': 'off' },
  });
  assert.deepEqual(b!.types, { Source: 'types/source.json' });
  assert.equal(b!.index, 'generated');
  assert.deepEqual(b!.rules, { 'id-missing': 'error', 'path-case': 'warning' });
});

test('ignores keys it does not know', () => {
  assert.deepEqual(problemsOf({ future: 1, bases: [{ path: 'a', later: true }] }), []);
});

test('reports every problem at once, and where it is', () => {
  assert.deepEqual(problemsOf({
    spec: 1,
    idKey: 'x id',
    exclude: ['{a,b}/**', '!keep.md', '../up'],
    pathFields: ['a..b'],
    components: 'manifest.json',
    index: 'auto',
    types: { Note: '/abs.json' },
    rules: { 'id-missing': 'fatal' },
    bases: [{ path: 'a' }, { path: 'a/' }, { path: '../b' }, {}, 'c'],
  }).map((problem) => problem.split(' ')[0]), [
    'exclude[0]', 'exclude[1]', 'exclude[2]', 'pathFields[0]', 'types["Note"]', 'components', 'index', 'rules["id-missing"]',
    'spec', 'idKey', 'bases[1].path', 'bases[2].path', 'bases[3].path', 'bases[4]',
  ]);
});

test('refuses text that is not a JSON object', () => {
  assert.match(problemsOf('{ "spec": ')[0]!, /^not valid JSON/);
  assert.deepEqual(problemsOf('[]'), ['has to be a JSON object']);
});
