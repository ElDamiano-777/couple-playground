import { expect, test } from '@playwright/test';
import { api, pocPassword, transport } from './helpers/sharedTransport';

test('shows an import failure for a newly automatic store', async ({ page, context }) => {
  const server = transport();
  await server.attach(context);
  await page.clock.setFixedTime(new Date('2026-12-02T12:00:00Z'));
  await context.route(`${api}/rest/v1/offers?**`, route => route.fulfill({ json: [{ id: 'one', store: 'rewe', origin: 'import', household_id: null, title: 'Milch', brand: '', category: 'Lebensmittel und Getränke', quantity_text: '1 l', price_cents: 99, regular_price_cents: null, base_price_text: '', valid_from: '2026-11-30', valid_to: '2026-12-05' }] }));
  await context.route(`${api}/rest/v1/offer_import_runs?**`, route => route.fulfill({ json: [{ store: 'rewe', status: 'failed', started_at: '2026-12-02T09:00:00Z', finished_at: '2026-12-02T09:01:00Z' }] }));
  await context.route(`${api}/rest/v1/offer_match_rejections?**`, route => route.fulfill({ json: [] }));
  await page.goto('./?offers');
  await page.getByRole('button', { name: 'Masha', exact: true }).click();
  await page.getByLabel('Password', { exact: true }).fill(pocPassword);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('button', { name: 'Shopping', exact: true }).click();
  await page.getByRole('button', { name: /This week’s offers/ }).click();
  await expect(page.getByText('REWE offers could not be updated. Please check the brochure.')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Product catalog' })).toBeVisible();
});
