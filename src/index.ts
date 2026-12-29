// Widger's library: files in, findings and edits out (SPEC.md R-WID-25).
export { check } from './check.ts';
export type { CheckOptions, CheckResult, Finding } from './check.ts';
export type { Change, FileInput, FileMap } from './files.ts';
export { fix } from './fix.ts';
export type { FixOptions } from './fix.ts';
export { newId, pageIds } from './ids.ts';
export type { PageId, RandomBytes } from './ids.ts';
export { OKF_PATH_FIELDS, pathFieldValues } from './pathFields.ts';
export type { PathFieldValue } from './pathFields.ts';
export { readRepository } from './repository.ts';
export type { KnowledgeBase, MarkdownFile, Page, Repository } from './repository.ts';
export { needsText, readSettings, SETTINGS_PATH, SettingsError, SPEC_VERSION } from './settings.ts';
export type { BaseSettings, Settings, Severity } from './settings.ts';
