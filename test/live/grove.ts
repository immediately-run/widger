// Opens examples/gardening, which `widger init --grove` prepared, in Grove on immediately.run
// ([WID-11](../../tickets/WID-11.md)). Run `npm run test:live` after a push.
import { commit, waitForText, withPage } from './browser.ts';

await withPage(async (page) => {
  await page.goto(`https://immediately.run/present/github/immediately-run/widger/${commit}/bundle/examples/gardening/`, { waitUntil: 'domcontentloaded' });
  const home = await waitForText(page, 'Gardening notes', 'Start at the contents.');
  await home.getByRole('link', { name: 'contents' }).first().click({ timeout: 10_000 });
  const contents = await waitForText(page, 'why the roots stay covered');
  await contents.getByRole('link', { name: 'Sow beans in May' }).first().click({ timeout: 10_000 });
  const decision = await waitForText(page, 'Frost came after 1 May');
  await decision.getByRole('link', { name: 'moved with their soil' }).first().click({ timeout: 10_000 });
  await waitForText(page, 'Bare roots wilt the same day');
  console.log(`The home page, the contents and two .md pages show their text at ${commit}`);
});
