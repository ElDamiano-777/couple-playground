import { test, expect } from '@playwright/test';
import { togetherRecipes } from '../src/offers/togetherRecipes';
import { discoverRecipes, togetherProvider } from '../src/offers/recipeProvider';
import { recipeNeeds } from '../src/offers/purchasePlan';
import type { Offer } from '../src/offers/useOffers';
import { readFileSync, statSync } from 'node:fs';
test('draft catalog has 52 structured two-person dinners', () => {
 expect(togetherRecipes).toHaveLength(52);
 expect(new Set(togetherRecipes.map(r=>r.id)).size).toBe(52);
 for (const recipe of togetherRecipes) {
  expect(recipe.ingredients.some(i=>i.main)).toBeTruthy(); expect(recipe.steps.length).toBeGreaterThan(1);
  expect(recipe.prepMinutes).toBeGreaterThan(0); expect(recipe.cookMinutes).toBeGreaterThan(0);
  expect(recipe.ingredients.every(i=>i.aliases.length>=2)).toBeTruthy();
  const needs=recipeNeeds({recipe_ingredients:recipe.ingredients.map(i=>`${i.quantity} ${i.name}`).join('\n'),recipe_servings:'2'},2);
  expect(needs.length,recipe.title).toBe(recipe.ingredients.length);
  expect(needs.every(n=>n.amount!==null),recipe.title).toBeTruthy();
 }
});
test('every recipe has its own optimized local WebP image', () => {
 expect(new Set(togetherRecipes.map(recipe => recipe.image)).size).toBe(togetherRecipes.length);
 for (const recipe of togetherRecipes) {
  const file = `public/recipe-images/${recipe.id}.webp`;
  const bytes = readFileSync(file);
  expect(bytes.toString('ascii', 0, 4), recipe.title).toBe('RIFF');
  expect(bytes.toString('ascii', 8, 12), recipe.title).toBe('WEBP');
  expect(statSync(file).size, recipe.title).toBeLessThan(250_000);
 }
});
test('uses active main-ingredient offers without personal recipes',async()=>{
 const o={id:'potato',store:'kaufland',origin:'import',household_id:null,title:'Dtsch. Speisekartoffeln',brand:'',quantity_text:'2 kg',price_cents:189,regular_price_cents:279,base_price_text:'',category:'Fruit & Vegetables',valid_from:'2026-11-26',valid_to:'2026-12-05'} as Offer;
 const result=await discoverRecipes([o],'2026-11-30',togetherProvider,new AbortController().signal);
 expect(result.length).toBeGreaterThan(0); expect(result.every(r=>r.matched.some(m=>m.id==='potato'))).toBeTruthy();
 expect(await discoverRecipes([{...o,valid_to:'2026-11-29'}],'2026-11-30',togetherProvider,new AbortController().signal)).toHaveLength(0);
 expect(await discoverRecipes([{...o,title:'Butter'}],'2026-11-30',togetherProvider,new AbortController().signal)).toHaveLength(0);
});
