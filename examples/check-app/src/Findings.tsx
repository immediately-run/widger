import type { CheckResult } from '@immediately-run/widger';

export default function Findings({ result }: { result: CheckResult }) {
  return (
    <section>
      <h1>{`${result.errors} errors and ${result.warnings} warnings`}</h1>
      <ul>
        {result.findings.map((finding, i) => (
          <li key={i}>{`${finding.path}${finding.line === undefined ? '' : `:${finding.line}`}: ${finding.severity}: ${finding.message}`}</li>
        ))}
      </ul>
      <details>
        <summary>The findings as JSON</summary>
        <pre id="result">{JSON.stringify(result)}</pre>
      </details>
    </section>
  );
}
