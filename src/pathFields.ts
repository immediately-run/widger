// Frontmatter fields that hold paths (SPEC.md R-WID-12, [WID-2](../tickets/WID-2.md)).
import type { FrontmatterValue, ParsedFrontmatter } from '@immediately-run/mdx-plugins/frontmatter';

/** OKF's own path fields (OKF 0.3 §6.2). */
export const OKF_PATH_FIELDS: readonly string[] = [
  'resource',
  'sources[].resource',
  'computation',
  'executor.resource',
  'attester.resource',
  'superseded_by',
];

/** A value found in a path field. It can also be a URL or, in `sources`, a description. */
export interface PathFieldValue {
  /** Where it is, such as `sources[0].resource`. */
  field: string;
  /** The same place as keys and list positions, for finding it in the YAML. */
  keys: readonly (string | number)[];
  value: string;
}

/** Whether a field is written as names joined by dots, each with `[]` after it if it holds a list. */
export function isPathField(field: string): boolean {
  return /^[^.[\]\s]+(\[\])?(\.[^.[\]\s]+(\[\])?)*$/.test(field);
}

/** The values in OKF's path fields, and in the `extra` ones that the settings name. */
export function pathFieldValues(frontmatter: ParsedFrontmatter, extra: readonly string[] = []): PathFieldValue[] {
  const found: PathFieldValue[] = [];
  const collect = (value: FrontmatterValue | undefined, steps: readonly string[], keys: (string | number)[], field: string): void => {
    const [step, ...rest] = steps;
    if (step === undefined) {
      if (typeof value === 'string' && value.trim() !== '') found.push({ field, keys, value });
    } else if (step === '[]') {
      if (Array.isArray(value)) value.forEach((item, i) => collect(item, rest, [...keys, i], `${field}[${i}]`));
    } else if (value !== null && typeof value === 'object' && !Array.isArray(value) && Object.hasOwn(value, step)) {
      collect(value[step], rest, [...keys, step], field === '' ? step : `${field}.${step}`);
    }
  };
  for (const field of new Set([...OKF_PATH_FIELDS, ...extra])) {
    collect(frontmatter, field.split('.').flatMap((name) => (name.endsWith('[]') ? [name.slice(0, -2), '[]'] : [name])), [], '');
  }
  return found;
}
