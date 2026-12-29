import type { RuleExamples } from '../helpers.ts';
import { idExamples } from './ids.ts';
import { indexExamples } from './indexes.ts';
import { linkExamples } from './links.ts';
import { mdxExamples } from './mdx.ts';
import { okfExamples } from './okf.ts';

/** The examples for every rule. A rule without one that passes and one that is reported fails `npm test`. */
export const EXAMPLES: Record<string, RuleExamples> = { ...okfExamples, ...idExamples, ...linkExamples, ...mdxExamples, ...indexExamples };
