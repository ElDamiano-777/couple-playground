import { expect, test } from '@playwright/test';
import { api, pocPassword, transport } from './helpers/sharedTransport';

test('a full weekly catalog keeps shopping and recipe discovery responsive', async ({ page, context, browserName }) => {
  test.setTimeout(60_000);
  const server = transport();
  for (let index = 0; index < 60; index++) server.seedFavorite(`Favorite ${index}`, '');
  await server.attach(context);
  await page.clock.setFixedTime(new Date('2026-11-27T12:00:00Z'));

  const rows = Array.from({ length: 900 }, (_, index) => ({
    origin: 'import', household_id: null, store: 'kaufland', category: 'Fruit & Vegetables',
    brand: '', valid_from: '2026-11-26', valid_to: '2026-11-29', regular_price_cents: 279,
    base_price_text: '', id: String(index), title: index === 0 ? 'Dtsch. Speisekartoffeln' :
      index === 1 ? 'Rinderhack' : `Apfel Sorte ${index}`, quantity_text: '2 kg', price_cents: 189,
  }));
  await context.route(`${api}/rest/v1/offers?**`, route => route.fulfill({ json: rows }));
  await context.route(`${api}/rest/v1/offer_import_runs?**`, route => route.fulfill({ json: [] }));
  await context.route(`${api}/rest/v1/offer_match_rejections?**`, route => route.fulfill({ json: [] }));
  if (browserName === 'chromium') {
    const session = await context.newCDPSession(page);
    await session.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  }

  await page.goto('./?offers');
  await page.getByRole('button', { name: 'Masha', exact: true }).click();
  await page.getByLabel('Password', { exact: true }).fill(pocPassword);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  const navigation = page.getByRole('navigation', { name: 'Main navigation' });
  await navigation.getByRole('button', { name: 'Shopping', exact: true }).click();
  const offers = page.getByRole('button', { name: /This week’s offers/ });
  await expect(offers).toBeVisible({ timeout: 15_000 });

  const start = performance.now();
  await offers.click();
  await page.locator('.discover-recipes').getByRole('button', { name: /Beef and potato skillet/ }).waitFor({ timeout: 45_000 });
  const elapsed = Math.round(performance.now() - start);
  console.log(`Offer click to matching recipe: ${elapsed} ms`);
  expect(elapsed).toBeLessThan(2000);
});
