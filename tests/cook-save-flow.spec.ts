import { expect, test } from '@playwright/test';
import { api, pocHome, pocMasha, pocPassword, transport } from './helpers/sharedTransport';

test('recommendations reject butter-only recipes and review selected ingredients', async ({page,context}) => {
  const server=transport(); await server.attach(context);
  await page.clock.setFixedTime(new Date('2026-11-27T12:00:00Z'));
  const base={origin:'import',household_id:null,store:'kaufland',category:'Markenartikel',brand:'',valid_from:'2026-11-26',valid_to:'2026-11-29',regular_price_cents:null,base_price_text:''};
  await context.route(`${api}/rest/v1/offers?**`,r=>r.fulfill({json:[{...base,id:'a',title:'Äpfel',quantity_text:'1 kg',price_cents:150},{...base,id:'b',title:'Gouda',quantity_text:'200 g',price_cents:200},{...base,id:'c',title:'Butter',quantity_text:'250 g',price_cents:100},{...base,id:'d',title:'Hähnchenbrustfilet',quantity_text:'je Packung',price_cents:400}]}));
  await context.route(`${api}/rest/v1/offer_import_runs?**`,r=>r.fulfill({json:[]}));
  await context.route(`${api}/rest/v1/offer_match_rejections?**`,r=>r.fulfill({json:[]}));
  await context.route(`${api}/rest/v1/folder_entries?**`,r=>r.fulfill({json:[{id:'one',household_id:pocHome,created_by:pocMasha,kind:'recipe',title:'Butter only',recipe_servings:'2',recipe_ingredients:'100 g Butter\n200 g cucumber',recipe_instructions:''},{id:'two',household_id:pocHome,created_by:pocMasha,kind:'recipe',title:'Matched dinner',recipe_servings:'2',recipe_ingredients:'100 g Gouda\n100 g Äpfel',recipe_instructions:''},{id:'three',household_id:pocHome,created_by:pocMasha,kind:'recipe',title:'Unclear pack dinner',recipe_servings:'2',recipe_ingredients:'100 g Hähnchenbrust',recipe_instructions:''}]}));
  await page.goto('./?offers'); await page.getByRole('button',{name:'Masha',exact:true}).click(); await page.getByLabel('Password',{exact:true}).fill(pocPassword); await page.getByRole('button',{name:'Sign in',exact:true}).click();
  await page.getByRole('navigation',{name:'Main navigation'}).getByRole('button',{name:'Shopping',exact:true}).click(); await page.getByRole('button',{name:/This week’s offers/}).click();
  await expect(page.getByText('Butter only')).toHaveCount(0);
  const unclear=page.locator('.offer-recipe').filter({hasText:'Unclear pack dinner'}); await expect(unclear).toBeVisible(); await expect(unclear).toContainText('Cost unknown'); await expect(unclear).toContainText('pack size unclear');
  const recipe=page.locator('.offer-recipe').filter({hasText:'Matched dinner'}); await expect(recipe).toBeVisible(); await recipe.locator('summary').click();
  await expect(recipe).toContainText('Required:'); await expect(recipe).toContainText('Estimated amount used:');
  await recipe.getByRole('button',{name:'Add to shopping list'}).click();
  const dialog=page.getByRole('dialog',{name:'Review shopping'}); await expect(dialog).toBeVisible(); await expect(dialog.getByRole('checkbox')).toHaveCount(2);
});
