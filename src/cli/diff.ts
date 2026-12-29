// Shows a change for `--dry-run` ([WID-7](../../tickets/WID-7.md)).
import type { Change } from '../files.ts';

/** The lines that differ, with `-` and `+` in front and the line numbers of the old and new text. */
export function describeChange(before: string | undefined, { path, text }: Change): string {
  if (before === undefined) return `${path} (new)\n${lines(text).map((line) => `+ ${line}`).join('\n')}`;
  const [old, now] = [lines(before), lines(text)];
  const shown: string[] = [path];
  let i = 0;
  let j = 0;
  while (i < old.length || j < now.length) {
    if (i < old.length && old[i] === now[j]) {
      i++;
      j++;
      continue;
    }
    const [nextOld, nextNow] = nextSame(old, now, i, j);
    shown.push(`@@ line ${i + 1} @@`, ...old.slice(i, nextOld).map((line) => `- ${line}`), ...now.slice(j, nextNow).map((line) => `+ ${line}`));
    [i, j] = [nextOld, nextNow];
  }
  return shown.join('\n');
}

const lines = (text: string): string[] => text.replace(/\r?\n$/, '').split(/\r?\n/);

/** The nearest place after a difference where both texts go on the same way. */
function nextSame(old: readonly string[], now: readonly string[], i: number, j: number): [number, number] {
  const farthest = old.length - i + (now.length - j);
  for (let distance = 1; distance <= farthest; distance++) {
    for (let skipped = Math.max(0, distance - (now.length - j)); skipped <= Math.min(distance, old.length - i); skipped++) {
      const [a, b] = [i + skipped, j + distance - skipped];
      if (a === old.length && b === now.length) return [a, b];
      if (a < old.length && b < now.length && old[a] === now[b]) return [a, b];
    }
  }
  return [old.length, now.length];
}
