// A browser for the tests on immediately.run. They need the network and a pushed commit, so `npm test`
// leaves them out. Playwright isn't a dependency: install it globally, or set NODE_PATH to where it is.
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';

export interface Page {
  goto(url: string, options: { waitUntil: 'domcontentloaded' }): Promise<unknown>;
  frames(): Frame[];
  waitForTimeout(ms: number): Promise<void>;
}

export interface Frame {
  url(): string;
  evaluate<T>(run: () => T): Promise<T>;
  locator(selector: string): { fill(text: string): Promise<void>; click(): Promise<void>; evaluate<T>(run: (element: { textContent: string }) => T): Promise<T> };
  getByRole(role: 'link', options: { name: string }): { first(): { click(options: { timeout: number }): Promise<void> } };
}

export async function withPage(use: (page: Page) => Promise<void>): Promise<void> {
  const { chromium } = createRequire(import.meta.url)('playwright') as { chromium: { launch(options: object): Promise<{ newPage(): Promise<Page>; close(): Promise<void> }> } };
  const proxy = process.env['HTTPS_PROXY'] ? new URL(process.env['HTTPS_PROXY']) : undefined;
  const browser = await chromium.launch(proxy ? { proxy: { server: proxy.origin, bypass: '127.0.0.1', username: decodeURIComponent(proxy.username), password: decodeURIComponent(proxy.password) } } : {});
  try {
    await use(await browser.newPage());
  } finally {
    await browser.close();
  }
}

/** Wait until a frame shows all of these texts, and return that frame. */
export async function waitForText(page: Page, ...texts: string[]): Promise<Frame> {
  let shown: string[] = [];
  for (const end = Date.now() + 60_000; Date.now() < end; await page.waitForTimeout(500)) {
    const frames = page.frames();
    shown = await Promise.all(frames.map((frame) => frame.evaluate(() => (globalThis as unknown as { document: { body?: { innerText: string } } }).document.body?.innerText ?? '').catch(() => '')));
    const found = shown.findIndex((text) => texts.every((wanted) => text.includes(wanted)));
    if (found !== -1) return frames[found]!;
  }
  throw new Error(`Not shown: ${texts.join(' | ')}\n${shown.join('\n---\n').slice(0, 3000)}`);
}

/** The commit to test: the one given, or the current one, which has to be pushed. */
export const commit = process.argv[2] ?? execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
