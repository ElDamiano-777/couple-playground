import { expect, test } from '@playwright/test';
import type { PurchaseChange } from "../src/shared/useSharedShopping";
import { api, pocHome, pocMasha, pocPassword, transport } from './helpers/sharedTransport';

test.use({ serviceWorkers: 'block' });

test('food catalog and combined recipe pack preview work on the shopping list', async ({ page, context }) => {
  const server = transport();
  await server.attach(context);
  await page.clock.setFixedTime(new Date('2026-11-27T12:00:00Z'));
  const offer = { origin: 'import', household_id: null, store: 'lidl', category: 'Markenartikel', brand: 'Testmarke',
    valid_from: '2026-11-28', valid_to: '2026-11-29', regular_price_cents: null, base_price_text: '' };
  await context.route(`${api}/rest/v1/offers?**`, route => route.fulfill({ json: [
    { ...offer, id: 'gouda-large', title: 'Gouda', quantity_text: '300 g', price_cents: 220, regular_price_cents: 310 },
    { ...offer, id: 'gouda-small', title: 'Gouda', quantity_text: '100 g', price_cents: 130, regular_price_cents: 180 },
    { ...offer, id: 'apple', store: 'kaufland', title: 'Äpfel', quantity_text: '1 kg', price_cents: 150,
      photo: 'https://kaufland.media.schwarz/is/image/schwarz/test?YWJj' },
    { ...offer, id: 'decoration', title: 'Adventsgesteck', quantity_text: '1 Stück', price_cents: 200 },
  ] }));
  await context.route('https://kaufland.media.schwarz/**', route => route.fulfill({
    contentType: 'image/png', body: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aP1cAAAAASUVORK5CYII=', 'base64'),
  }));
  await context.route(`${api}/rest/v1/offer_import_runs?**`, route => route.fulfill({ json: [] }));
  await context.route(`${api}/rest/v1/offer_match_rejections?**`, route => route.fulfill({ json: [] }));
  await context.route(`${api}/rest/v1/folder_entries?**`, route => route.fulfill({ json: ['Toast', 'Auflauf', 'Apfeldessert', 'Mehlsuppe'].map((title, index) => ({
    id: `recipe-${index}`, household_id: pocHome, created_by: pocMasha, kind: 'recipe', title,
    recipe_servings: '2', recipe_ingredients: ['100 g Gouda', '100 g Gouda', '100 g Äpfel', '100 g Mehl'][index],
  })) }));
  const favorite = { id: 'favorite-gouda', household_id: pocHome, name: 'Gouda', brand: 'Testmarke', quantity: '250 g', category: 'Home', flavor: '', size: '',
    photo: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aP1cAAAAASUVORK5CYII=' };
  await context.route(`${api}/rest/v1/shopping_favorites?**`, route => route.fulfill({ json: [favorite] }));
  let dinner: unknown;
  await context.route(`${api}/rest/v1/rpc/add_offer_recipe_dinner`, route => {
    dinner = route.request().postDataJSON();
    return route.fulfill({ json: { id: 'new-dinner' } });
  });
  let saved: Record<string, unknown>[] = [];
  await context.route(`${api}/rest/v1/rpc/save_purchase_preview`, async route => {
    saved = [...saved, ...(route.request().postDataJSON().changes as PurchaseChange[]).map((change, index) => ({
      id: `shopping-${saved.length + index}`, name: change.name, notes: change.notes, category: 'Home', household_id: pocHome,
      bought: false, created_by: pocMasha, purchase_plan: change.plan, favorite_id: change.favoriteId ?? null,
    }))];
    await route.fulfill({ json: null });
  });
  await context.route(`${api}/rest/v1/shopping_items?**`, route => route.fulfill({ json: saved }));
  await page.goto('./?offers');
  await page.getByRole('button', { name: 'Masha', exact: true }).click();
  await page.getByLabel('Password', { exact: true }).fill(pocPassword);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();

  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('button', { name: 'Shopping', exact: true }).click();
  await page.getByRole('button', { name: /This week’s offers/ }).click();
  const catalog = page.getByText('Alle Lebensmittelangebote (3)');
  await expect(catalog).toBeVisible();
  const favorites = page.getByRole('region', { name: /Eure Favoriten im Angebot/ });
  await expect(favorites.getByText('Euer Favoritenfoto').first()).toBeVisible();
  await expect(page.getByRole('searchbox', { name: 'Search offers' })).toHaveCount(0);
  await catalog.click();
  await expect(page.getByRole('img', { name: 'Äpfel' })).toBeVisible();
  const store = page.locator('.offer-catalog .offer-store-group').filter({ has: page.getByRole('heading', { name: 'Lidl', exact: true }) });
  await expect(store.getByRole('heading', { name: 'Lidl' })).toBeVisible();
  await expect(store.getByRole('heading', { name: 'Käse' })).toBeVisible();
  await expect(page.getByText('Adventsgesteck')).toHaveCount(0);
  await expect(page.locator('.offer-catalog').getByText('Testmarke · 300 g')).toBeVisible();
  await expect(page.locator('.offer-catalog').getByText('Testmarke · 100 g')).toBeVisible();

  for (const recipe of ['Toast', 'Auflauf']) {
    const card = page.locator('.offer-recipe').filter({ hasText: recipe });
    await card.locator('summary').click();
    await expect(card).toContainText('1,30 €');
    await expect(card).toContainText('0,50 € günstiger');
    await expect(card).toContainText('Im Angebot: Gouda (Lidl)');
    await expect(card).toContainText('Einkauf ab 2026-11-28');
    await card.getByRole('checkbox', { name: 'Für gemeinsamen Einkauf auswählen' }).check();
  }
  await expect(page.getByText('Mehlsuppe', { exact: true })).toHaveCount(0);
  const appleRecipe = page.locator('.offer-recipe').filter({ hasText: 'Apfeldessert' });
  await appleRecipe.locator('summary').click();
  await appleRecipe.getByRole('button', { name: 'Auf die Einkaufsliste' }).click();
  await expect(page.getByText('Shopping list updated.')).toBeVisible();
  expect(saved[0]?.name).toBe('Äpfel');
  await expect(page.getByRole('dialog', { name: 'Einkauf prüfen' })).toHaveCount(0);
  const firstRecipe = page.locator('.offer-recipe').filter({ hasText: 'Toast' });
  await firstRecipe.getByLabel('Wochentag für Toast').selectOption('2026-11-30');
  await firstRecipe.getByRole('button', { name: 'Im Wochenplan speichern' }).click();
  await expect(firstRecipe.getByRole('status')).toContainText('Montag');
  expect(dinner).toEqual({ p_recipe_id: 'recipe-0', p_week_start: '2026-11-30', p_day_index: 0 });
  await page.getByRole('button', { name: 'Ausgewählte Rezepte gemeinsam prüfen' }).click();
  const preview = page.getByRole('dialog', { name: 'Einkauf prüfen' });
  await expect(preview).toContainText('200 g');
  await expect(preview).toContainText('1 × 300 g · Lidl · 2,20 €');
  await preview.getByRole('button', { name: 'Einkauf übernehmen' }).click();
  await expect(preview).toHaveCount(0);
  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('button', { name: 'Shopping', exact: true }).click();
  const list = page.getByRole('region', { name: 'Items to buy' });
  await expect(list.getByRole('heading', { name: 'Lidl' })).toBeVisible();
  await expect(list).toContainText('1 × 300 g');
  expect(saved.find(item => item.name === 'Gouda')?.favorite_id).toBe(favorite.id);
  await expect(list.locator('img[src^="data:"]')).toHaveAttribute('src', favorite.photo);
});
