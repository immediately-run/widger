// The only file that imports OKForest, so that it can be replaced in one place
// ([WID-2](../tickets/WID-2.md), [WID-3](../tickets/WID-3.md)).
import type { FrontmatterFinding } from '@okforest/validate/frontmatter';
import { checkFrontmatter, usableSchemas } from '@okforest/validate/frontmatter';

export { globToRegExp, OKF_FIELDS, parseOkfVersion } from '@okforest/okf';

/** Why a JSON Schema can't be used, or undefined if it can. */
export function schemaProblem(schema: unknown, path: string): string | undefined {
  // OKForest wants the type's name as the title. Widger's settings already say which type it is for.
  const data = isObject(schema) ? { ...schema, title: 'type' } : schema;
  const { problems } = usableSchemas([{ path, text: '', data, name: 'type', locate: () => undefined }]);
  return problems[0]?.message;
}

/**
 * A schema that also allows some keys, with any value unless it says otherwise. For OKF's fields this
 * is needed: OKForest hides those that `properties` doesn't name, so `required` would never find them.
 */
export function allowKeys(schema: Record<string, unknown>, keys: readonly string[]): Record<string, unknown> {
  const named = isObject(schema['properties']) ? schema['properties'] : {};
  return { ...schema, properties: { ...Object.fromEntries(keys.map((key) => [key, true])), ...named } };
}

/** What is wrong with a page's frontmatter by its type's schema. */
export function schemaFindings(schema: Record<string, unknown>, frontmatter: Record<string, unknown>, type: string, path: string): FrontmatterFinding[] {
  return checkFrontmatter(schema, frontmatter, type, path);
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
