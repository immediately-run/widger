import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { check, move } from '@immediately-run/widger';
import type { FileInput } from '@immediately-run/widger';
import Findings from './Findings';
import { readRepository } from './readRepository';
import { copyFiles, writeMove } from './writeRepository';

// An app may not change its own source, so it works on a copy in memory. A folder that somebody
// grants to the app, such as a space, is read and written in the same way, by its own path.
const SOURCE = '/app';
const COPY = '/tmp/check-app';

export default function App() {
  const [files, setFiles] = useState<FileInput[]>();
  const [message, setMessage] = useState('');

  useEffect(() => {
    const start = async (): Promise<void> => {
      const source = await readRepository(SOURCE);
      await copyFiles(SOURCE, COPY, source.map(({ path }) => path));
      setFiles(await readRepository(COPY));
    };
    start().catch((error: unknown) => setMessage(String(error)));
  }, []);

  const movePage = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const [from, to] = [String(form.get('from')), String(form.get('to'))];
    try {
      // Throws, before anything is written, when a link could not be corrected.
      const result = move(await readRepository(COPY), from, to, { random: (count) => crypto.getRandomValues(new Uint8Array(count)) });
      await writeMove(COPY, result);
      setFiles(await readRepository(COPY));
      setMessage(`Moved ${from} to ${to}, and changed ${result.changes.length} files.`);
    } catch (error) {
      setMessage(String(error));
    }
  };

  return (
    <main>
      <p role="status">{message}</p>
      {files === undefined ? (
        !message && <p>Checking…</p>
      ) : (
        <>
          <form onSubmit={(event) => void movePage(event)}>
            <label>
              Move <input name="from" placeholder="folder/page.md" required />
            </label>{' '}
            <label>
              to <input name="to" placeholder="other/page.md" required />
            </label>{' '}
            <button>Move</button>
          </form>
          <Findings result={check(files)} />
          <details>
            <summary>The files as JSON</summary>
            <pre id="files">{JSON.stringify(files)}</pre>
          </details>
        </>
      )}
    </main>
  );
}
