import { expect, test } from '@playwright/test';
import { api, pocPassword, transport } from './helpers/sharedTransport';

test('discovery works with no saved recipes and supports review, save and plan', async ({page,context}) => {
  await page.setViewportSize({width:390,height:844});
  const server=transport(); await server.attach(context);
  await page.clock.setFixedTime(new Date('2026-11-27T12:00:00Z'));
  await context.route(`${api}/rest/v1/offers?**`,r=>r.fulfill({json:[{origin:'import',household_id:null,store:'kaufland',category:'Fruit & Vegetables',brand:'',valid_from:'2026-11-26',valid_to:'2026-11-29',regular_price_cents:279,base_price_text:'',id:'potato',title:'Dtsch. Speisekartoffeln',quantity_text:'2 kg',price_cents:189},{origin:'import',household_id:null,store:'kaufland',category:'Fruit & Vegetables',brand:'',valid_from:'2026-11-26',valid_to:'2026-11-29',regular_price_cents:null,base_price_text:'',id:'onion',title:'Dtsch. Zwiebeln',quantity_text:'2 kg',price_cents:179}]}));
  await context.route(`${api}/rest/v1/offer_import_runs?**`,r=>r.fulfill({json:[]}));
  await context.route(`${api}/rest/v1/offer_match_rejections?**`,r=>r.fulfill({json:[]}));
  await context.route(`${api}/rest/v1/rpc/add_offer_recipe_dinner`,r=>r.fulfill({json:{}}));
  let added: any[] = []; await context.route(`${api}/rest/v1/rpc/save_purchase_preview`,r=>{ added = r.request().postDataJSON().changes; return r.fulfill({json:{}}); });
  await page.goto('./?offers'); await page.getByRole('button',{name:'Masha',exact:true}).click(); await page.getByLabel('Password',{exact:true}).fill(pocPassword); await page.getByRole('button',{name:'Sign in',exact:true}).click();
  await page.getByRole('navigation',{name:'Main navigation'}).getByRole('button',{name:'Shopping',exact:true}).click(); await page.getByRole('button',{name:/This week’s offers/}).click();
  const section=page.locator('.discover-recipes'); await section.getByRole('button',{name:'Beef',exact:true}).click(); await expect(section.getByRole('button',{name:/Beef and potato skillet/})).toBeVisible(); await section.getByLabel('Sort').selectOption('quickest'); await section.getByRole('button',{name:'All',exact:true}).click(); await section.getByLabel('Sort').selectOption('savings');
  await page.getByRole('button',{name:/Show more/}).click();
  const card=page.getByRole('button',{name:/Mushroom and potato pan/}); const image=card.locator('img'); await expect(image).toBeVisible(); await expect.poll(()=>image.evaluate((el: HTMLImageElement)=>el.naturalWidth)).toBeGreaterThan(0); const imageSrc=await image.getAttribute('src'); await card.click();
  let recipe=page.getByRole('dialog',{name:'Mushroom and potato pan'}); await expect(recipe).toBeVisible(); await expect(recipe.locator('.discovery-dish-photo')).toHaveAttribute('src',imageSrc!); await expect.poll(()=>recipe.locator('.discovery-dish-photo').evaluate((el: HTMLImageElement)=>el.naturalWidth)).toBeGreaterThan(0); await expect(recipe.locator('.discovery-ingredient').filter({hasText:'Onion'})).toContainText('Zwiebeln'); await expect(recipe.locator('.discovery-ingredient').filter({hasText:'Onion'})).toContainText('Required package quantity unknown');
  await recipe.getByRole('button',{name:'Increase servings'}).click(); await recipe.getByRole('button',{name:'Increase servings'}).click();
  await expect(recipe.getByLabel('Servings',{exact:true})).toHaveText('4'); await expect(recipe).toContainText('1,000'); await expect(recipe.locator('.discovery-cost')).toContainText('1,89'); await recipe.getByRole('checkbox',{name:'Already at home: Potatoes'}).check(); await expect(recipe.locator('.discovery-cost')).not.toContainText('1,89'); await recipe.getByRole('checkbox',{name:'Already at home: Potatoes'}).uncheck();
  const home=recipe.getByRole('checkbox'); for(let n=1;n<await home.count();n++) await home.nth(n).check(); await recipe.getByRole('button',{name:'Add ingredients to shopping list'}).click();
  const dialog=page.getByRole('dialog',{name:'Review shopping'}); await expect(dialog.getByRole('checkbox')).toHaveCount(1); await dialog.getByRole('button',{name:'Save to shopping list'}).click(); await expect(dialog).toBeHidden(); expect(added).toHaveLength(1); expect(added[0].name).toMatch(/potato/i);
  await page.getByRole('button',{name:/Mushroom and potato pan/}).click(); recipe=page.getByRole('dialog',{name:'Mushroom and potato pan'});
  await recipe.getByRole('button',{name:'Save recipe',exact:true}).click(); await expect(recipe.getByText('Recipe saved to your shared collection.')).toBeVisible();
  await recipe.getByLabel('Dinner date').fill('2026-11-28'); await recipe.getByRole('button',{name:'Save & plan dinner'}).click(); await expect(recipe.getByText('Recipe saved and dinner planned.')).toBeVisible();
});
