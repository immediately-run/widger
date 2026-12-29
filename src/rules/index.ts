// All the rules (SPEC.md R-WID-17).
import { idDuplicate, idInvalid, idMissing, idRemoved } from './ids.ts';
import { linkBroken, linkSection, pageUnlisted } from './links.ts';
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
  pageUnlisted,
];
