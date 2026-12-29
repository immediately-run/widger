// Shows that a knowledge base is useful with only Git and a text editor ([WID-19](../../tickets/WID-19.md)):
// an agent that has the section in AGENTS.md, but no `widger` and no skills, finds an answer, adds a page and
// marks one as replaced. Each task starts from a fresh copy, and the result is compared with what is expected.
//
// It needs Claude Code on the PATH, signed in. The arguments go to it: node test/live/agent.ts --model haiku
import assert from 'node:assert/strict';
import { execFile, execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { run } from '../../src/cli/run.ts';
import type { CheckResult, PageSummary } from '../../src/index.ts';

const root = new URL('../..', import.meta.url).pathname;

interface Task {
  name: string;
  /** What a person would ask. It says nothing about the format: that is for AGENTS.md to explain. */
  prompt: string;
  prepare?: (folder: string) => void;
  /** Every file that may be new or changed. */
  changes: string[];
  verify: (answer: string, page: (path: string) => PageSummary | undefined, text: (path: string) => string) => void;
}

const TASKS: Task[] = [
  {
    name: 'find an answer',
    prompt: 'According to our gardening notes, in which week do we sow beans now? Answer with only the week and the month.',
    // An older page says April, and is marked as replaced. Only here: in the last task it would show how to do that.
    prepare: (folder) => {
      writeFileSync(join(folder, 'kb/decisions/sow-in-april.md'), '---\ntype: Decision\ntitle: Sow beans in April\nstatus: deprecated\nsuperseded_by: sow-in-may.md\nx-widger-id: q7m4v2kx8c\n---\n\n# Sow beans in April\n\nWe sow beans in the third week of April.\n');
      writeFileSync(join(folder, 'kb/index.md'), `${readFileSync(join(folder, 'kb/index.md'), 'utf8')}- [Sow beans in April](decisions/sow-in-april.md): when we sow.\n`);
    },
    changes: [],
    verify: (answer) => assert.match(answer, /^\W*(in )?(the )?second week of May\W*$/i),
  },
  {
    name: 'add a page',
    prompt: 'Add a lesson to our gardening notes, in the file kb/lessons/water-in-the-morning.md, with the title "Water in the morning". What we learned: leaves that stay wet overnight get mildew.',
    changes: ['kb/index.md', 'kb/lessons/water-in-the-morning.md'],
    verify: (_, page, text) => {
      const added = page('kb/lessons/water-in-the-morning.md');
      assert.equal(added?.type, 'Lesson');
      assert.equal(added.title, 'Water in the morning');
      assert.match(text('kb/lessons/water-in-the-morning.md'), /mildew/);
    },
  },
  {
    name: 'mark a page as replaced',
    prompt: 'We changed our mind about when to sow beans: we now sow them in the last week of April, under fleece. Record this decision in our gardening notes as kb/decisions/sow-under-fleece.md, and mark the decision to sow in May as replaced by it.',
    changes: ['kb/decisions/sow-in-may.md', 'kb/decisions/sow-under-fleece.md', 'kb/index.md'],
    verify: (_, page, text) => {
      assert.equal(page('kb/decisions/sow-under-fleece.md')?.type, 'Decision');
      assert.match(text('kb/decisions/sow-under-fleece.md'), /last week of April/i);
      const replaced = page('kb/decisions/sow-in-may.md');
      assert.equal(replaced?.status, 'deprecated');
      assert.equal(replaced.id, 'sjb4wqwn0x');
      assert.match(text('kb/decisions/sow-in-may.md'), /^superseded_by: *["']?(\.\/|\/decisions\/)?sow-under-fleece\.md["']?$/m);
      assert.match(text('kb/decisions/sow-in-may.md'), /We sow beans in the second week of May/);
    },
  },
];

async function trial({ name, prompt, prepare, changes, verify }: Task): Promise<string | undefined> {
  const folder = mkdtempSync(join(tmpdir(), 'widger-agent-'));
  const git = (...args: string[]): string => execFileSync('git', args, { cwd: folder, encoding: 'utf8' });
  let answer = '';
  try {
    git('init', '-q');
    cpSync(`${root}examples/gardening`, join(folder, 'kb'), { recursive: true });
    prepare?.(folder);
    run(['init', 'kb'], folder);
    for (const skills of ['.agents', '.claude']) rmSync(join(folder, skills), { recursive: true });
    writeFileSync(join(folder, 'CLAUDE.md'), '@AGENTS.md\n');
    git('add', '-A');
    git('-c', 'user.name=test', '-c', 'user.email=test@example.com', 'commit', '-qm', 'test');
    assert.equal(run(['check', '--strict'], folder).code, 0);

    // Nothing of the person who runs this: no settings, instructions or servers of their own.
    const { CLAUDE_CODE_ADDITIONAL_DIRECTORIES_CLAUDE_MD: _, ...env } = process.env;
    const args = ['-p', prompt, '--setting-sources', 'project', '--strict-mcp-config', '--disable-slash-commands', '--no-session-persistence', '--permission-mode', 'acceptEdits', '--tools', 'Read,Edit,Write,Glob,Grep,Bash', '--allowedTools', 'Bash(git *)', ...process.argv.slice(2)];
    const agent = promisify(execFile)('claude', args, { cwd: folder, env, encoding: 'utf8', timeout: 150_000 });
    agent.child.stdin?.end();
    answer = (await agent).stdout.trim();

    const changed = git('status', '--porcelain', '-uall').split('\n').filter(Boolean).map((line) => line.slice(3));
    assert.deepEqual(changed.sort(), changes);
    const pages: PageSummary[] = JSON.parse(run(['list', '--json'], folder).stdout!);
    verify(answer, (path) => pages.find((page) => page.path === path), (path) => readFileSync(join(folder, path), 'utf8'));
    const { findings }: CheckResult = JSON.parse(run(['check', '--json'], folder).stdout!);
    // A new page has no ID until `widger check --fix`. Anything else, such as a page that no index lists, is a mistake.
    assert.deepEqual(findings.filter(({ rule }) => rule !== 'id-missing'), []);
    console.log(`ok: ${name}`);
    return undefined;
  } catch (error) {
    return `not ok: ${name}\n${String((error as Error).message)}\nThe agent said: ${answer}\n${existsSync(folder) ? git('diff', 'HEAD') : ''}`;
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

const problems = (await Promise.all(TASKS.map(trial))).filter((problem) => problem !== undefined);
for (const problem of problems) console.error(problem);
process.exitCode = problems.length > 0 ? 1 : 0;
