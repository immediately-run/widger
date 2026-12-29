// All the rules (spec/TOOL_SPEC.md R-WID-17).
import { idDuplicate, idInvalid, idMissing, idRemoved } from './ids.ts';
import { indexStale } from './indexes.ts';
import { linkBroken, linkSection, pageUnlisted } from './links.ts';
import { componentProps, componentUnknown, libraryUndescribed, mdxInvalid, mdxNotReady, pagelinkInvalid, pagelinkStale } from './mdx.ts';
import { frontmatterInvalid, okfVersion, pathCase, typeMissing, typeSchema } from './okf.ts';
import type { Rule } from './rule.ts';

export const RULES: readonly Rule[] = [
  frontmatterInvalid,
  okfVersion,
  typeMissing,
  typeSchema,
  pathCase,
  idMissing,
  idInvalid,
  idDuplicate,
  idRemoved,
  linkBroken,
  linkSection,
  pagelinkInvalid,
  pagelinkStale,
  mdxInvalid,
  mdxNotReady,
  libraryUndescribed,
  componentUnknown,
  componentProps,
  pageUnlisted,
  indexStale,
];
