import { expect, test } from '@playwright/test';
import { api, pocHome, pocMasha, pocPassword, transport } from './helpers/sharedTransport';
import { offerWeek } from '../src/offers/useOffers';

test('Berlin dates follow midnight across daylight saving time', () => {
  expect(offerWeek(new Date('2026-03-28T23:30:00Z')).today).toBe('2026-03-29');
  expect(offerWeek(new Date('2026-10-25T22:30:00Z')).today).toBe('2026-10-25');
  expect(offerWeek(new Date('2026-10-25T23:30:00Z')).today).toBe('2026-10-26');
});

test('mobile catalog combines filters and hides expired offers', async ({ page, context }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const server = transport(); await server.attach(context);
  await page.clock.setFixedTime(new Date('2026-11-27T12:00:00Z'));
  const base = { origin: 'import', household_id: null, brand: 'Testbrand', quantity_text: '200 g', regular_price_cents: 300, base_price_text: '', category: '', photo: null };
  const image = (w: number, h: number) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="100%" height="100%" fill="orange"/></svg>`)}`;
  await context.route(`${api}/rest/v1/offers?**`, route => route.fulfill({ json: [
    ...[["Tall bottle", 60, 200], ["Wide box", 220, 80], ["Carton", 110, 160], ["Bag", 140, 190]].map(([title, w, h], index) => ({ ...base, id: `shape-${index}`, store: 'kaufland', title, photo: image(Number(w), Number(h)), regular_price_cents: index === 2 ? null : 300, price_cents: 200, valid_from: '2026-11-26', valid_to: '2026-11-28' })),
    { ...base, id: 'soft-cake', store: 'kaufland', title: 'Soft Cake Orange', brand: 'Griesson', price_cents: 200, valid_from: '2026-11-26', valid_to: '2026-11-28' },
    ...['Erdbeeren', 'Erdbeerjoghurt', 'Erdbeer Früchtetee'].map((title, index) => ({ ...base, id: `ambiguous-${index}`, store: 'kaufland', title, category: 'Markenartikel', price_cents: 200, valid_from: '2026-11-26', valid_to: '2026-11-28' })),
    { ...base, id: 'now', store: 'kaufland', title: 'Gouda', photo: image(60, 200), price_cents: 200, valid_from: '2026-11-26', valid_to: '2026-11-28' },
    { ...base, id: 'soon', store: 'aldi_sued', title: 'Mozzarella', price_cents: 150, valid_from: '2026-11-28', valid_to: '2026-12-04' },
    { ...base, id: 'old', store: 'kaufland', title: 'Expired secret', price_cents: 99, valid_from: '2026-11-20', valid_to: '2026-11-26' },
  ] }));
  await context.route(`${api}/rest/v1/offer_import_runs?**`, route => route.fulfill({ json: [] }));
  await context.route(`${api}/rest/v1/offer_match_rejections?**`, route => route.fulfill({ json: [] }));
  await context.route(`${api}/rest/v1/shopping_favorites?**`, route => route.fulfill({ json: [{ id: 'favorite', household_id: pocHome, name: 'Gouda', brand: 'Testbrand', quantity: '200 g', category: 'Home', flavor: '', size: '' }] }));
  await page.goto('./?offers');
  await page.getByRole('button', { name: 'Masha', exact: true }).click();
  await page.getByLabel('Password', { exact: true }).fill(pocPassword);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('button', { name: 'Shopping', exact: true }).click();
  await page.getByRole('button', { name: /This week’s offers/ }).click();
  await expect(page.getByRole('heading', { name: 'Product catalog' })).toBeVisible();
  await expect(page.getByText('Expired secret')).toHaveCount(0);
  await expect(page.getByText('Mozzarella')).toHaveCount(0);
  await page.getByRole('searchbox', { name: 'Search products and brands' }).fill('Erdbeer');
  await expect(page.getByText('Erdbeerjoghurt')).toBeVisible();
  await expect(page.getByText('Erdbeer Früchtetee')).toBeVisible();
  await page.getByRole('button', { name: 'Fruit & Vegetables', exact: true }).click();
  await expect(page.getByText('Erdbeeren', {exact: true})).toBeVisible();
  await expect(page.getByText('Erdbeerjoghurt')).toHaveCount(0);
  await expect(page.getByText('Erdbeer Früchtetee')).toHaveCount(0);
  await page.getByRole('button', { name: 'Reset filters' }).click();
  await page.getByRole('button', { name: 'Sweets & Snacks', exact: true }).click();
  await page.getByRole('group', {name:'Subcategories'}).getByRole('button', {name:/Cookies/}).click();
  await expect(page.getByText('Soft Cake Orange')).toBeVisible();
  await expect(page.getByText('Erdbeeren', {exact:true})).toHaveCount(0);
  await page.getByRole('button', { name: 'Reset filters' }).click();
  await page.getByRole('button', { name: 'Coming soon' }).click();
  await expect(page.getByText('Mozzarella')).toBeVisible();
  await expect(page.locator('.offer-validity[data-upcoming="true"]')).toBeVisible();
  await expect(page.getByText('Gouda')).toHaveCount(0);
  await page.getByRole('button', { name: /ALDI SÜD/ }).click();
  await page.getByRole('button', { name: 'Dairy & Eggs' }).click();
  await page.getByRole('searchbox', { name: 'Search products and brands' }).fill('mozz');
  await expect(page.getByText('Mozzarella')).toBeVisible();
  await page.getByRole('button', { name: 'Filters', exact: true }).click();
  await page.getByLabel('Max €').fill('1');
  await expect(page.getByText('No offers match these filters.')).toBeVisible();
  await page.getByRole('button', { name: 'Reset filters' }).click();
  await expect(page.getByText('Gouda').first()).toBeVisible();
  await expect(page.getByText('Expired secret')).toHaveCount(0);
  await expect(page.locator('.offer-product-grid .offer-card').filter({ hasText: 'Tall bottle' }).locator('.offer-discount')).toHaveText('−33%');
  await expect(page.locator('.offer-product-grid .offer-card').filter({ hasText: 'Carton' }).locator('.offer-discount')).toHaveCount(0);
  await expect(page.locator('.offer-market-logo')).toHaveCount(6);
  for (const theme of ['dark', 'light']) {
    await page.evaluate(value => document.documentElement.setAttribute('data-theme', value), theme);
    for (const name of ['Tall bottle', 'Wide box', 'Carton', 'Bag']) {
      const img = page.getByRole('img', { name });
      await expect(img).toBeVisible();
      const dimensions = await img.evaluate(element => { const image = element.getBoundingClientRect(); const parent = element.parentElement!.getBoundingClientRect(); return { fit: getComputedStyle(element).objectFit, image: {left: image.left, right: image.right, top: image.top, bottom: image.bottom}, parent: {left: parent.left, right: parent.right, top: parent.top, bottom: parent.bottom} }; });
      expect(dimensions.fit).toBe('contain');
      expect(await img.evaluate(element => getComputedStyle(element.parentElement!).backgroundColor)).toBe('rgb(255, 255, 255)');
      expect(dimensions.image.left).toBeGreaterThanOrEqual(dimensions.parent.left);
      expect(dimensions.image.right).toBeLessThanOrEqual(dimensions.parent.right);
      expect(dimensions.image.top).toBeGreaterThanOrEqual(dimensions.parent.top);
      expect(dimensions.image.bottom).toBeLessThanOrEqual(dimensions.parent.bottom);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  }
  const favoriteImage = page.locator('.offer-favorite-list img').first();
  expect(await favoriteImage.evaluate(element => element.getBoundingClientRect().height <= element.parentElement!.getBoundingClientRect().height)).toBe(true);
  await page.getByRole('button', { name: 'List view', exact: true }).click();
  expect(await page.getByRole('img', { name: 'Tall bottle' }).evaluate(element => getComputedStyle(element).objectFit === 'contain' && element.getBoundingClientRect().height <= element.parentElement!.getBoundingClientRect().height)).toBe(true);
  await page.getByRole('button', { name: 'View details for Tall bottle' }).click();
  await expect(page.getByRole('dialog', { name: 'Offer details' })).toContainText('Tall bottle');
  await page.getByRole('dialog', { name: 'Offer details' }).getByRole('button', { name: 'Close' }).click();
});
