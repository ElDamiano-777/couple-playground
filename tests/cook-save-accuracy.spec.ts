import { expect, test } from '@playwright/test';
import { amountLabel, offerMatchesIngredient, parseAmount, recipeMatchScore, recipeMatchTier, recipeNeeds } from '../src/offers/purchasePlan';
import type { Offer } from '../src/offers/useOffers';

test('cooking units and readable portions preserve safe amounts', () => {
  expect(parseAmount('2 EL', true)).toEqual({ value: 30, unit: 'ml' });
  expect(parseAmount('2 tsp', true)).toEqual({ value: 10, unit: 'ml' });
  expect(amountLabel({value: 41.667, unit:'g'})).toBe('≈ 40 g');
  expect(amountLabel({value: 333.333, unit:'g'})).toBe('≈ 330 g');
  expect(amountLabel({value: 0.667, unit:'pc'})).toBe('⅔ pieces');
  expect(amountLabel({value: 1, unit:'pc'})).toBe('1 piece');
  expect(amountLabel({value: 166.667, unit:'ml'})).toBe('≈ 170 ml');
  expect(recipeNeeds({recipe_ingredients:'2 EL olive oil', recipe_servings:'4'}, 2)[0].amount).toEqual({value:15,unit:'ml'});
  expect(recipeNeeds({recipe_ingredients:'2 EL olive oil', recipe_servings:'4'}, 2)[0].text).toBe('1 tbsp');
});

test('relevance requires a main ingredient, even without calculable packages', () => {
  const line = (name:string, matched:boolean) => ({need:{name,amount:null,text:''},plan:{need:null,packs:matched ? [{} as never] : [],group:''},saving:0});
  expect(recipeMatchScore([line('butter',true),line('beef',false)])).toBeNull();
  expect(recipeMatchScore([line('butter',true),line('oil',true)])).toBeNull();
  expect(recipeMatchScore([line('beef',true),line('tomato',true)])).not.toBeNull();
  expect(recipeMatchScore([{...line('beef',false), matchingOffer: {id:'offer'} as Offer}])).not.toBeNull();
  expect(recipeMatchScore([{...line('butter',false), matchingOffer: {id:'offer'} as Offer}])).toBeNull();
});

test('product identity is exact and restricted products are excluded', () => {
  const offer = (title:string) => ({title,brand:'',quantity_text:'',base_price_text:'',category:''} as Offer);
  const need = (name:string) => ({name,amount:null,text:''});
  expect(offerMatchesIngredient(need('strawberries'),offer('strawberry yogurt'))).toBe(false);
  expect(offerMatchesIngredient(need('fruit'),offer('fruit tea'))).toBe(false);
  expect(offerMatchesIngredient(need('juice'),offer('Saft-Bockwurst'))).toBe(false);
  expect(offerMatchesIngredient(need('whisky'),offer('whisky'))).toBe(false);
});


test('ranking rejects butter and onions alone and distinguishes main ingredient matches', () => {
  const line = (name:string, matched:boolean, pack:boolean) => ({need:{name,amount:null,text:''},plan:{need:null,packs:pack ? [{} as never] : [],group:''},saving:0,matchingOffer:matched ? {id:name} as Offer : undefined});
  expect(recipeMatchTier([line('butter',true,true),line('onions',true,true),line('mushrooms',false,false)])).toBeNull();
  expect(recipeMatchTier([line('butter',true,true),line('red onion',true,true)])).toBeNull();
  expect(recipeMatchTier([line('mushrooms',true,false)])).toBe('More ideas');
  expect(recipeMatchTier([line('mushrooms',true,true)])).toBe('Good deals');
  expect(recipeMatchTier([line('mushrooms',true,true),line('onions',true,true)])).toBe('Best deals');
});
