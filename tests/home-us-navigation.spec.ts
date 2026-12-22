import { expect, test } from '@playwright/test';
import { mainNavigation } from './navigation';
import { pocPassword, transport } from './helpers/sharedTransport';

test.use({ serviceWorkers: 'block' });

test('Today is the starting page and Wir leads to the shared sections in both themes', async ({ page, context }) => {
  await transport().attach(context);
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto('./');
  await page.getByRole('button', { name: 'Masha', exact: true }).click();
  await page.getByLabel('Password', { exact: true }).fill(pocPassword);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Heute.' })).toBeVisible();

  const nav = mainNavigation(page);
  await expect(nav.getByRole('button', { name: 'Heute', exact: true })).toHaveAttribute('aria-current', 'page');
  await nav.getByRole('button', { name: 'Wir', exact: true }).click();
  const couplePage = page.locator('.couple-page');
  const links = couplePage.locator('.section-links').first().getByRole('button');
  await expect(links.locator('.section-link-label')).toHaveText(['Erinnerungen', 'Love Notes', 'Wunschlisten', 'Ausflugsideen']);
  for (const theme of ['light', 'dark']) {
    await page.locator('html').evaluate((element, theme) => element.setAttribute('data-theme', theme), theme);
    await expect(links.first()).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }

  await couplePage.getByRole('button', { name: 'Love Notes', exact: true }).click();
  await expect(page.getByRole('heading', { name: /Love Notes/ })).toBeVisible();
  await page.getByRole('button', { name: '← Wir' }).click();
  await couplePage.getByRole('button', { name: 'Erinnerungen', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Shared Memories.' })).toBeVisible();
  await page.getByRole('button', { name: '← Wir' }).click();
  await couplePage.getByRole('button', { name: 'Wunschlisten', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Wishlist.' })).toBeVisible();

  await page.reload();
  await expect(page.getByRole('heading', { name: 'Heute.' })).toBeVisible();
});
