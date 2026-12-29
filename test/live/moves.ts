// Moves every page of a repository's knowledge bases to another folder and back, in memory, and checks after each
// move that nothing new is wrong and every link leads to the same page. Nothing is written.
//   node test/live/moves.ts <repository> [part/parts]
import assert from 'node:assert/strict';
import { listPages } from '../../src/index.ts';
import { readFiles } from '../../src/cli/git.ts';
import { moveThereAndBack } from '../moves.ts';
import type { KnownLinks } from '../moves.ts';

const [root, share = '1/1'] = process.argv.slice(2);
assert.ok(root, 'Name the folder of a repository');
const [part, parts] = share.split('/').map(Number) as [number, number];
const input = readFiles(root);
const pages = listPages(input);
const mine = pages.filter((_, i) => i % parts === part - 1);
const known: KnownLinks = new Map();
for (const page of mine) moveThereAndBack(input, page, known);
console.log(`${root}: ${mine.length} of ${pages.length} pages moved there and back`);
