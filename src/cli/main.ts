#!/usr/bin/env node
// The `widger` command's entry point ([WID-3](../../tickets/WID-3.md)); the work is in run.ts.
import { run } from './run.ts';

const { code, stdout, stderr } = run(process.argv.slice(2), process.cwd());
if (stdout) process.stdout.write(`${stdout}\n`);
if (stderr) process.stderr.write(`${stderr}\n`);
// Not process.exit(), which can cut off output that is still being written to a pipe.
process.exitCode = code;
