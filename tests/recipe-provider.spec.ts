import {expect, test} from '@playwright/test';
import {discoverRecipes, type RecipeProvider} from '../src/offers/recipeProvider';
import type {Offer} from '../src/offers/useOffers';
const offer = {id:'potato',store:'kaufland',origin:'import',household_id:null,title:'Dtsch. Speisekartoffeln',brand:'',quantity_text:'2 kg',price_cents:189,regular_price_cents:279,base_price_text:'',category:'Fruit & Vegetables',valid_from:'2026-11-30',valid_to:'2026-12-05'} as Offer;
const recipe = {id:'one',title:'Potato dinner',photo:'',source:'https://example.com/recipe',providerUrl:'https://www.themealdb.com/meal/one',ingredients:'400 g Potatoes\n100 g Butter',instructions:'Cook until done.',category:'Vegetarian'};
test('discovery works without saved recipes, deduplicates results and validates ingredients',async()=>{
 const provider:RecipeProvider = {search:async()=>['one','one','wrong','side'],detail:async id=> id==='wrong' ? {...recipe,id,ingredients:'200 g Strawberries'} : id==='side' ? {...recipe,id,category:'Side'} : recipe};
 const result=await discoverRecipes([offer],'2026-11-30',provider,new AbortController().signal);
 expect(result).toHaveLength(1); expect(result[0].matched.map(item=>item.id)).toEqual(['potato']); expect(result[0].saving).toBe(90);
});
test('discovery excludes restricted ingredients and non-main offer matches',async()=>{
 const provider:RecipeProvider={search:async()=>['one'],detail:async()=>({...recipe,ingredients:'200 g Potatoes\n100 ml wine'})};
 expect(await discoverRecipes([offer],'2026-11-30',provider,new AbortController().signal)).toHaveLength(0);
 expect(await discoverRecipes([{...offer,title:'Butter'}],'2026-11-30',provider,new AbortController().signal)).toHaveLength(0);
});
