// The values that frontmatter can hold. Written out here, so that the published types need no other
// package ([WID-12](../tickets/WID-12.md)).

export type FrontmatterValue = string | number | boolean | null | FrontmatterValue[] | { [key: string]: FrontmatterValue };

export type ParsedFrontmatter = Record<string, FrontmatterValue>;

/** Why frontmatter can't be read. */
export interface FrontmatterError {
  kind: 'yaml' | 'not-a-map' | 'not-json';
  message: string;
  /** The YAML parser's own name for the mistake, such as `DUPLICATE_KEY`. */
  code?: string;
  /** In the file, from 1. */
  line?: number;
  column?: number;
}

/** Where a value is in frontmatter: the names and list positions that lead to it. */
export type Keys = readonly (string | number)[];
