import { test, expect, type Page } from '@playwright/test';
import { transport, pocPassword } from './helpers/sharedTransport';

async function login(page: Page, name: string) {
  await page.goto('./'); await page.getByRole('button', {name,exact:true}).click();
  await page.getByLabel('Password',{exact:true}).fill(pocPassword); await page.getByRole('button',{name:'Sign in',exact:true}).click();
  await page.getByRole('navigation',{name:'Main navigation'}).getByRole('button',{name:'Shopping',exact:true}).click();
}

test('clear purchased applies across categories and synchronizes without touching active items', async ({browser}) => {
  const server=transport();
  server.seedShopping('Active milk','',false,'Home'); server.seedShopping('Active litter','',false,'Pets');
  server.seedShopping('Bought bread','',true,'Home'); server.seedShopping('Bought treats','',true,'Pets'); server.seedShopping('Bought wipes','',true,'Kids');
  server.seedFavorite('Favorite tea','data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO5X0QAAAABJRU5ErkJggg==');
  const a=await browser.newContext({viewport:{width:375,height:812},serviceWorkers:'block'}), b=await browser.newContext({viewport:{width:375,height:812},serviceWorkers:'block'});
  await server.attach(a); await server.attach(b);
  const first=await a.newPage(), second=await b.newPage();
  try {
    await login(first,'Masha'); await login(second,'Damian');
    const categories=first.getByRole('group',{name:'Shopping categories'}); await categories.getByRole('button',{name:/Pets/}).click();
    await first.getByLabel('Search shopping list').fill('litter');
    await expect(first.locator('.shopping-purchased summary')).toHaveText('Purchased (3)');
    await first.getByRole('button',{name:'Clear purchased'}).click();
    let dialog=first.getByRole('dialog',{name:'Remove all 3 purchased items from your shopping list?'}); await expect(dialog).toBeVisible();
    await expect(dialog).toHaveCSS('background-color', 'rgb(38, 36, 45)');
    await first.evaluate(() => { document.documentElement.dataset.theme = 'light'; });
    await expect(dialog).toHaveCSS('background-color', 'rgb(255, 250, 245)');
    await first.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
    await dialog.getByRole('button',{name:'Cancel'}).click(); await expect(dialog).toBeHidden();
    await expect(first.locator('.shopping-purchased summary')).toHaveText('Purchased (3)');
    await first.getByRole('button',{name:'Clear purchased'}).click(); dialog=first.getByRole('dialog',{name:'Remove all 3 purchased items from your shopping list?'});
    await dialog.getByRole('button',{name:'Clear all'}).click(); await expect(dialog).toBeHidden();
    await expect(first.locator('.shopping-purchased')).toHaveCount(0); await expect(first.getByRole('button',{name:'Clear purchased'})).toHaveCount(0);
    await expect(first.getByRole('button',{name:/Active litter/})).toBeVisible();
    await first.getByLabel('Search shopping list').clear(); await categories.getByRole('button',{name:/All/}).click(); await expect(first.getByRole('button',{name:/Active milk/})).toBeVisible();
    await second.evaluate(() => window.dispatchEvent(new Event('focus'))); await expect(second.locator('.shopping-purchased')).toHaveCount(0);
    await expect(second.getByRole('button',{name:/Active milk/})).toBeVisible(); await expect(second.getByRole('button',{name:/Active litter/})).toBeVisible();
    await first.getByRole('button',{name:'+ Quick Add Item'}).click(); await expect(first.getByText('Favorite tea')).toBeVisible();
  } finally { await a.close(); await b.close(); }
});
