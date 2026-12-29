// Prints the npm tag to publish under, `next` for a release candidate and `latest` for the rest. Fails when the
// Git tag of the release isn't the version in package.json ([WID-13](../tickets/WID-13.md)).
import { readFileSync } from 'node:fs';

const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as { version: string };
const tag = process.argv[2];
if (tag !== `v${version}`) {
  console.error(`The release's tag is ${tag}, and package.json says ${version}. Tag it v${version}, or change the version.`);
  process.exit(1);
}
console.log(version.includes('-') ? 'next' : 'latest');
