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
test('matches all six stores without treating expired or restricted offers as alternatives',async()=>{
 const stores=['kaufland','aldi_sued','lidl','rewe','edeka','netto'] as const;
 const rows=stores.map((store,index)=>({...offer,id:`store-${index}`,store}));
 const provider:RecipeProvider = {search:async()=>['one'],detail:async()=>recipe};
 const [result]=await discoverRecipes([...rows,{...offer,id:'expired',valid_to:'2026-11-29'},{...offer,id:'restricted',title:'Kartoffel Likör'}],'2026-11-30',provider,new AbortController().signal);
 expect(result.alternatives.map(row=>row.store).sort()).toEqual([...stores].sort());
 expect(result.matched).toHaveLength(1);
 expect(result.alternatives.some(row=>row.id==='expired'||row.id==='restricted')).toBeFalsy();
});
test('matches plain yogurt and ALDI chicken without matching flavored or breaded products', async()=>{
 const {offerMatchesIngredient}=await import('../src/offers/purchasePlan');
 const need=(name:string)=>({name,amount:null,text:''});
 expect(offerMatchesIngredient(need('chicken breast'),{...offer,title:'Hähnchen-Brustfilet Teilstücke 1,5 kg'})).toBeTruthy();
 expect(offerMatchesIngredient(need('chicken breast'),{...offer,title:'Hähnchen-Brustfilet Teilstücke paniert 1,5 kg'})).toBeFalsy();
 expect(offerMatchesIngredient(need('Plain yogurt'),{...offer,title:'Naturjoghurt 500 g, 3,5 % Fett'})).toBeTruthy();
 expect(offerMatchesIngredient(need('Plain yogurt'),{...offer,title:'Naturjoghurt Erdbeere 500 g, 3,5 % Fett'})).toBeFalsy();
});
test('discounted main ingredients rank above savings on supporting ingredients',async()=>{
 const provider:RecipeProvider={terms:['potatoes','chicken breast'],search:async()=>['potato-dinner','chicken-dinner'],detail:async id=>({...recipe,id,ingredients:id==='chicken-dinner'?'200 g Chicken breast\n20 g Butter':'200 g Potatoes\n20 g Butter',mainIngredients:id==='chicken-dinner'?['Chicken breast']:['Potatoes']})};
 const rows=[{...offer,regular_price_cents:null},{...offer,id:'chicken',title:'Hähnchenbrustfilet',price_cents:400,regular_price_cents:450},{...offer,id:'butter',title:'Butter',price_cents:100,regular_price_cents:300}];
 const results=await discoverRecipes(rows,'2026-11-30',provider,new AbortController().signal);
 expect(results.map(r=>r.recipe.id)).toEqual(['chicken-dinner','potato-dinner']);
});
