import { useEffect, useState } from 'react';
import { check } from '@immediately-run/widger/src/index.ts';
import type { CheckResult } from '@immediately-run/widger/src/index.ts';
import { readFiles } from './readRepository';

export default function App() {
  const [result, setResult] = useState<CheckResult>();
  const [problem, setProblem] = useState<string>();

  useEffect(() => {
    readFiles()
      .then((files) => setResult(check(files)))
      .catch((error: unknown) => setProblem(String(error)));
  }, []);

  if (problem) return <p role="alert">{problem}</p>;
  if (!result) return <p>Checking…</p>;
  return (
    <main>
      <h1>{`${result.errors} errors and ${result.warnings} warnings`}</h1>
      <ul>
        {result.findings.map((finding, i) => (
          <li key={i}>{`${finding.path}${finding.line === undefined ? '' : `:${finding.line}`}: ${finding.severity}: ${finding.message}`}</li>
        ))}
      </ul>
      <details>
        <summary>As JSON</summary>
        <pre id="result">{JSON.stringify(result)}</pre>
      </details>
    </main>
  );
}
