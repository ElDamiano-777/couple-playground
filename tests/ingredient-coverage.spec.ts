import { test, expect } from '@playwright/test';
import { writeFileSync, mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { ingredientDetails } from '../src/collections/recipeDetails';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ProductIllustration } from '../src/shared/ProductIllustration';
import { recognizeIngredient, ingredientIdentities, normalizeIngredient } from '../src/shared/ingredientRecognition';
import { togetherRecipes } from '../src/offers/togetherRecipes';

const samples: [string, string | null][] = [
  ['Lime', 'lime'], ['Limette', 'lime'], ['Knoblauchzehen', 'garlic'], ['Olivenöl', 'olive oil'],
  ['rote Paprikaschoten', 'bell pepper'], ['Ginger puree', 'ginger'], ['King prawns', 'prawns'],
  ['Hühnerbrühe', 'chicken stock'], ['etwas Brühepulver', 'stock'], ['Indonesian Style Spice Mix', 'spice mix'],
  ['Garam masala', 'garam masala'], ['Oregano', 'oregano'], ['Grüne Bohnen', 'green beans'],
  ['Kokosmilch', 'coconut milk'], ['Zucker', 'sugar'], ['Tomatenmark', 'tomato paste'],
  ['Passierte Tomaten', 'passata'], ['Fett für die Form', 'fat for baking'],
  ['schwarzer Pfeffer', 'black pepper'], ['pepper', null], ['unfamiliar ingredient xyz', null],
];

test('ingredient recognition covers bundled recipes and multilingual examples', () => {
  const rows = togetherRecipes.flatMap(recipe => recipe.ingredients.map(item => ({ recipe:recipe.id, name:item.name, ...recognizeIngredient(item.name) })));
  const aliases = togetherRecipes.flatMap(recipe => recipe.ingredients.flatMap(item => item.aliases.map(name => ({ recipe:recipe.id, name, ...recognizeIngredient(name) }))));
  // Extract literal recipe fixtures from test source; never reads private household data.
  const fixtureLines: { file:string; text:string }[] = [];
  for (const file of readdirSync('tests').filter(name=>name.endsWith('.ts'))) {
    const source = readFileSync(`tests/${file}`, 'utf8');
    const patterns = [/\bseedRecipe\([^,]+,\s*(['"])((?:\\.|(?!\1).)*?)\1/gs, /\brecipe_ingredients\s*:\s*(['"])((?:\\.|(?!\1).)*?)\1/gs];
    for (const pattern of patterns) for (const match of source.matchAll(pattern)) fixtureLines.push({file,text:match[2].replace(/\\n/g,'\n')});
    for (const array of source.matchAll(/\brecipeIngredient\s*:\s*\[([^\]]*)\]/gs)) {
      for (const match of array[1].matchAll(/(['"])((?:\\.|(?!\1).)*?)\1/gs)) fixtureLines.push({file,text:match[2].replace(/\\n/g,'\n')});
    }
  }
  const fixtures = fixtureLines.flatMap(({file,text})=>ingredientDetails(text).ingredients.filter(item=>!item.heading).map(item=>({file,name:item.name,...recognizeIngredient(item.name)})));
  const byAlias = new Map<string, Set<string>>();
  for (const entry of ingredientIdentities) for (const alias of entry.aliases) { const key=normalizeIngredient(alias); const ids=byAlias.get(key) ?? new Set<string>(); ids.add(entry.identity); byAlias.set(key,ids); }
  const ambiguousAliases = [...byAlias].filter(([,ids])=>ids.size>1).map(([alias,ids])=>({alias,identities:[...ids]}));
  const failures = samples.flatMap(([name, expected]) => recognizeIngredient(name).identity === expected ? [] : [{ name, expected, actual:recognizeIngredient(name) }]);
  const report = { identities:ingredientIdentities.length, recipes:togetherRecipes.length, entries:rows.length, counts:Object.fromEntries(['exact','synonym','related','unknown'].map(key=>[key,rows.filter(row=>row.match===key).length])), aliasCounts:Object.fromEntries(['exact','synonym','related','unknown'].map(key=>[key,aliases.filter(row=>row.match===key).length])), categoryFallbacks:rows.filter(row=>['vegetables','fruit','meat','fish','beans','grain','herb','spice','sauce','baking','seeds','nuts'].includes(row.visual)), fixtureEntries:fixtures, fixtureUnknown:fixtures.filter(row=>row.match==='unknown'), ambiguousAliases, unrecognized:rows.filter(row=>row.match==='unknown'), unrecognizedAliases:aliases.filter(row=>row.match==='unknown'), ambiguousOrIncorrect:failures, entriesByRecipe:rows };
  mkdirSync('test-results', {recursive:true}); writeFileSync('test-results/ingredient-coverage.json', JSON.stringify(report,null,2));
  console.log('Ingredient coverage:', JSON.stringify({identities:report.identities,recipes:report.recipes,entries:report.entries,counts:report.counts,aliasCounts:report.aliasCounts,categoryFallbacks:report.categoryFallbacks.length,fixtureEntries:report.fixtureEntries.length,fixtureUnknown:report.fixtureUnknown,ambiguousAliases:report.ambiguousAliases,unrecognized:report.unrecognized,unrecognizedAliases:report.unrecognizedAliases,ambiguousOrIncorrect:failures}));
  expect(renderToStaticMarkup(createElement(ProductIllustration,{name:'unfamiliar ingredient xyz',ingredient:true}))).toContain('data-illustration="ingredient"');
  expect(renderToStaticMarkup(createElement(ProductIllustration,{name:'Coconut milk'}))).toContain('data-illustration="coconutMilk"');
  expect(failures).toEqual([]);
  expect(report.unrecognized).toEqual([]);
  expect(report.unrecognizedAliases).toEqual([]);
  expect(report.fixtureUnknown).toEqual([]);
  expect(report.ambiguousAliases).toEqual([]);
});
