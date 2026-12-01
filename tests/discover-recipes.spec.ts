import { expect, test } from '@playwright/test';
import { api, pocPassword, transport } from './helpers/sharedTransport';

test('discovery works with no saved recipes and supports review, save and plan', async ({page,context}) => {
  await page.setViewportSize({width:390,height:844});
  const server=transport(); await server.attach(context);
  await page.clock.setFixedTime(new Date('2026-11-27T12:00:00Z'));
  await context.route(`${api}/rest/v1/offers?**`,r=>r.fulfill({json:[{origin:'import',household_id:null,store:'kaufland',category:'Fruit & Vegetables',brand:'',valid_from:'2026-11-26',valid_to:'2026-11-29',regular_price_cents:279,base_price_text:'',id:'potato',title:'Dtsch. Speisekartoffeln',quantity_text:'2 kg',price_cents:189,photo:'https://example.com/potatoes.jpg'},{origin:'import',household_id:null,store:'kaufland',category:'Fruit & Vegetables',brand:'',valid_from:'2026-11-26',valid_to:'2026-11-29',regular_price_cents:null,base_price_text:'',id:'onion',title:'Dtsch. Zwiebeln',quantity_text:'2 kg',price_cents:179},{origin:'import',household_id:null,store:'aldi_sued',category:'Fruit & Vegetables',brand:'',valid_from:'2026-11-26',valid_to:'2026-11-29',regular_price_cents:null,base_price_text:'',id:'aldi-potato',title:'Dtsch. Speisekartoffeln',quantity_text:'2 kg',price_cents:199}]}));
  await context.route(`${api}/rest/v1/offer_import_runs?**`,r=>r.fulfill({json:[]}));
  await context.route(`${api}/rest/v1/offer_match_rejections?**`,r=>r.fulfill({json:[]}));
  await context.route(`${api}/rest/v1/rpc/add_offer_recipe_dinner`,r=>r.fulfill({json:{}}));
  let added: any[] = []; await context.route(`${api}/rest/v1/rpc/save_purchase_preview`,r=>{ added = r.request().postDataJSON().changes; return r.fulfill({json:{}}); });
  await page.goto('./?offers'); await page.getByRole('button',{name:'Masha',exact:true}).click(); await page.getByLabel('Password',{exact:true}).fill(pocPassword); await page.getByRole('button',{name:'Sign in',exact:true}).click();
  await page.getByRole('navigation',{name:'Main navigation'}).getByRole('button',{name:'Shopping',exact:true}).click(); await page.getByRole('button',{name:/This week’s offers/}).click();
  const section=page.locator('.discover-recipes'); await section.getByRole('button',{name:'Beef',exact:true}).click(); await expect(section.getByRole('button',{name:/Beef and potato skillet/})).toBeVisible(); await section.getByLabel('Sort').selectOption('quickest'); await section.getByRole('button',{name:'All',exact:true}).click(); await section.getByLabel('Sort').selectOption('savings');
  await page.getByRole('button',{name:/Show more/}).click();
  const card=page.getByRole('button',{name:/Mushroom and potato pan/}); const image=card.locator('img'); await expect(image).toBeVisible(); await expect.poll(()=>image.evaluate((el: HTMLImageElement)=>el.naturalWidth)).toBeGreaterThan(0); const imageSrc=await image.getAttribute('src'); await card.click();
  let recipe=page.getByRole('dialog',{name:'Mushroom and potato pan'}); await expect(recipe).toBeVisible(); await expect(recipe.locator('.discovery-ingredient').filter({hasText:'Potatoes'})).toContainText('ALDI SÜD'); await expect(recipe.locator('.discovery-dish-photo')).toHaveAttribute('src',imageSrc!); await expect.poll(()=>recipe.locator('.discovery-dish-photo').evaluate((el: HTMLImageElement)=>el.naturalWidth)).toBeGreaterThan(0); await expect(recipe.locator('.discovery-ingredient').filter({hasText:'Onion'})).toContainText('Zwiebeln'); await expect(recipe.locator('.discovery-ingredient').filter({hasText:'Onion'})).toContainText('Required package quantity unknown');
  await expect(recipe.locator('.discovery-cost')).toContainText('unknown'); await recipe.locator('.discovery-cost-info summary').click(); await expect(recipe.locator('.discovery-cost-info')).toContainText('Unknown prices are excluded'); await expect(recipe.getByText('0 of 2 steps completed')).toBeVisible(); await recipe.getByRole('checkbox',{name:'Mark step 1 complete'}).check(); await expect(recipe.getByText('1 of 2 steps completed')).toBeVisible(); await recipe.getByRole('checkbox',{name:'Mark step 1 complete'}).uncheck();
  await recipe.getByRole('button',{name:'Increase servings'}).click(); await recipe.getByRole('button',{name:'Increase servings'}).click();
  await expect(recipe.getByLabel('Servings',{exact:true})).toHaveText('4'); await expect(recipe).toContainText('1,000'); await expect(recipe.locator('.discovery-cost')).toContainText('1,89'); await recipe.getByRole('checkbox',{name:'Already at home: Potatoes'}).check(); await expect(recipe.locator('.discovery-cost')).not.toContainText('1,89'); await recipe.getByRole('checkbox',{name:'Already at home: Potatoes'}).uncheck();
  const home=recipe.getByRole('checkbox',{name:/Already at home:/}); for(let n=1;n<await home.count();n++) await home.nth(n).check(); await recipe.getByRole('button',{name:'Add ingredients to shopping list'}).click();
  const dialog=page.getByRole('dialog',{name:'Review shopping'}); await expect(dialog.getByRole('checkbox')).toHaveCount(1); await dialog.getByRole('button',{name:'Save to shopping list'}).click(); await expect(dialog).toBeHidden(); expect(added).toHaveLength(1); expect(added[0].name).toMatch(/potato/i); expect(added[0].notes).toContain('1,000'); expect(added[0].plan.packs[0]).toMatchObject({store:'kaufland',price:189,quantity:'2 kg',photoUrl:'https://example.com/potatoes.jpg'});
  await expect(page.getByRole('button',{name:/Mushroom and potato pan/})).toContainText('ALDI SÜD'); await page.getByRole('button',{name:/Mushroom and potato pan/}).click(); recipe=page.getByRole('dialog',{name:'Mushroom and potato pan'});
  await recipe.getByRole('button',{name:'Save recipe',exact:true}).click(); await expect(recipe.getByText('Recipe saved to your shared collection.')).toBeVisible();
  await recipe.getByLabel('Dinner date').fill('2026-11-28'); await recipe.getByRole('button',{name:'Save & plan dinner'}).click(); await expect(recipe.getByText('Recipe saved and dinner planned.')).toBeVisible();
});

test('salmon photo remains uncropped and opens a closable fullscreen viewer on mobile', async ({page,context}) => {
  await page.setViewportSize({width:390,height:844});
  const server=transport(); await server.attach(context);
  await page.clock.setFixedTime(new Date('2026-11-27T12:00:00Z'));
  await context.route(`${api}/rest/v1/offers?**`,r=>r.fulfill({json:[{origin:'import',household_id:null,store:'kaufland',category:'Fish & Seafood',brand:'',valid_from:'2026-11-26',valid_to:'2026-11-29',regular_price_cents:699,base_price_text:'',id:'salmon',title:'Lachs',quantity_text:'300 g',price_cents:499}]}));
  await context.route(`${api}/rest/v1/offer_import_runs?**`,r=>r.fulfill({json:[]}));
  await context.route(`${api}/rest/v1/offer_match_rejections?**`,r=>r.fulfill({json:[]}));
  await page.goto('./?offers'); await page.getByRole('button',{name:'Masha',exact:true}).click(); await page.getByLabel('Password',{exact:true}).fill(pocPassword); await page.getByRole('button',{name:'Sign in',exact:true}).click();
  await page.getByRole('navigation',{name:'Main navigation'}).getByRole('button',{name:'Shopping',exact:true}).click(); await page.getByRole('button',{name:/This week’s offers/}).click();
  const section=page.locator('.discover-recipes'); if(await section.getByRole('button',{name:/Show more/}).count()) await section.getByRole('button',{name:/Show more/}).click();
  const card=section.getByRole('button',{name:/Lemon salmon with spinach rice/}); await expect(card).toBeVisible(); const thumbnail=card.locator('img');
  await expect(thumbnail).toHaveCSS('object-fit','contain'); await card.click();
  const detail=page.getByRole('dialog',{name:'Lemon salmon with spinach rice',exact:true}); const image=detail.locator('.discovery-dish-photo'); await expect(image).toHaveCSS('object-fit','contain');
  const sizes=await image.evaluate((img:HTMLImageElement)=>({width:img.getBoundingClientRect().width,height:img.getBoundingClientRect().height,naturalWidth:img.naturalWidth,naturalHeight:img.naturalHeight}));
  expect(sizes.naturalWidth).toBeGreaterThan(0); expect(Math.abs(sizes.width/sizes.height-sizes.naturalWidth/sizes.naturalHeight)).toBeLessThan(.01);
  const openPhoto=detail.getByRole('button',{name:/image fullscreen/}); await openPhoto.click();
  const viewer=page.getByRole('dialog',{name:'Lemon salmon with spinach rice image'}); await expect(viewer).toBeVisible(); await expect(viewer.locator('img')).toHaveCSS('object-fit','contain'); await expect(viewer.locator('img')).toHaveAttribute('src',await image.getAttribute('src') as string);
  await viewer.getByRole('button',{name:'Close',exact:true}).click(); await expect(viewer).toBeHidden(); await expect(detail).toBeVisible(); await expect(openPhoto).toBeFocused();
  await openPhoto.click(); await page.keyboard.press('Escape'); await expect(viewer).toBeHidden(); await expect(detail).toBeVisible();
  await detail.getByRole('button',{name:'Close recipe'}).click(); await expect(detail).toBeHidden();
});
