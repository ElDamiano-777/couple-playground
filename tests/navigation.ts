import type { Page } from '@playwright/test';

export function mainNavigation(page: Page) {
  return page.getByRole('navigation', { name: 'Hauptnavigation', exact: true });
}

export async function openHome(page: Page) {
  await mainNavigation(page).getByRole('button', { name: 'Heute', exact: true }).click();
}

export async function openShopping(page: Page) {
  await mainNavigation(page).getByRole('button', { name: 'Einkauf', exact: true }).click();
}

async function openFamily(page: Page) {
  await mainNavigation(page).getByRole('button', { name: 'Wir', exact: true }).click();
  await page.getByRole('button', { name: 'Familie', exact: true }).click();
}

export async function openChildren(page: Page, add = false) {
  await openFamily(page);
  await page.getByRole('button', { name: 'Kinder', exact: true }).click();
  if (add) await page.getByRole('button', { name: 'Add child', exact: true }).click();
}

export async function openPets(page: Page) {
  await openFamily(page);
  await page.getByRole('button', { name: 'Haustiere', exact: true }).click();
}

export async function closeAddForm(page: Page) {
  const close = page.locator('form.add-sheet').getByRole('button', { name: 'Close', exact: true });
  if (await close.isVisible()) await close.click();
}

export async function openShoppingCategory(page: Page, category: 'Home' | 'Pets' | 'Kids') {
  await page.locator('.shopping-categories').getByRole('button', { name: new RegExp(`^${category}\\b`) }).click();
}

export async function openMoreShortcut(page: Page, name: 'Search Together' | 'Personal notes') {
  if (name === 'Search Together') {
    await page.getByRole('button', { name: 'App durchsuchen', exact: true }).click();
    return;
  }
  await page.getByRole('button', { name: 'Profil öffnen', exact: true }).click();
  await page.getByRole('button', { name: 'Persönliche Notizen', exact: true }).click();
}
