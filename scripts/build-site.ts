// Builds Widger's website into one self-contained page ([WID-22](../tickets/WID-22.md)).
//
//   node scripts/build-site.ts    writes site/index.html
//
// The Pages workflow (.github/workflows/cache.yml) publishes that file as the site's root page, and its
// `site-files` beside it. `plausibleScript` in site/site.json is the site's Plausible script ID (`pa-…`);
// with null, the page counts no visits.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const site = new URL('../site/', import.meta.url);

export function buildSite(): string {
  const read = (name: string) => readFileSync(new URL(`src/${name}`, site), 'utf8');
  const { analytics } = JSON.parse(readFileSync(new URL('site.json', site), 'utf8'));
  const id: string | null = analytics.plausibleScript;
  if (id !== null && !/^pa-[\w-]+$/.test(id)) throw new Error(`site.json: ${JSON.stringify(id)} is not a Plausible script ID`);
  const values: Record<string, string> = {
    STYLE: read('style.css'),
    SCRIPT: read('site.js'),
    ICON: `data:image/webp;base64,${readFileSync(new URL('src/icon-640.webp', site)).toString('base64')}`,
    // Plausible's own snippet, with the ID filled in.
    ANALYTICS: id
      ? `<script async src="https://plausible.io/js/${id}.js"></script>\n<script>window.plausible=window.plausible||function(){(plausible.q=plausible.q||[]).push(arguments)},plausible.init=plausible.init||function(i){plausible.o=i||{}};plausible.init()</script>`
      : '',
    ANALYTICS_NOTE: id ? 'Visits are counted with <a href="https://plausible.io/data-policy">Plausible</a>: no cookies, no personal data.' : '',
  };
  return read('index.html')
    .replace(/<!-- Widger's website:[\s\S]*?-->/, '<!-- Built by scripts/build-site.ts. Edit the files in site/src/ and run `npm run site`, not this one. -->')
    .replace(/\{\{([A-Z_]+)\}\}/g, (placeholder, name) => {
      if (!(name in values)) throw new Error(`unknown placeholder ${placeholder}`);
      return values[name]!;
    });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) writeFileSync(new URL('index.html', site), buildSite());
