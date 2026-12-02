import { hasPriceCondition, indexIngredientOffers, isMainIngredient, offerMatchesIngredient, recipeNeeds, type Need } from './purchasePlan';
import { isRestrictedOffer } from '../../supabase/functions/_shared/foodOffers';
import type { Offer } from './useOffers';
import { togetherRecipes } from './togetherRecipes';

export type DiscoveryRecipe = { id: string; title: string; photo: string; source: string; providerUrl: string; ingredients: string; instructions: string; category: string; mainIngredients?: string[]; aliases?: Record<string, string[]>; servings?: number; prepMinutes?: number; cookMinutes?: number; review?: string };
export interface RecipeProvider { terms?: string[]; search(ingredient: string, signal: AbortSignal): Promise<string[]>; detail(id: string, signal: AbortSignal): Promise<DiscoveryRecipe | null> }
export const togetherProvider: RecipeProvider = {
  terms: [...new Set(togetherRecipes.flatMap(recipe => recipe.ingredients.filter(ingredient => ingredient.main).flatMap(ingredient => ingredient.aliases)))],
  async search(ingredient) { return togetherRecipes.filter(recipe => recipe.ingredients.some(item => item.main && item.aliases.includes(ingredient))).map(recipe => recipe.id); },
  async detail(id) {
    const recipe = togetherRecipes.find(item => item.id === id);
    if (!recipe) return null;
    return { id: recipe.id, title: recipe.title, photo: recipe.image, source: `https://eldamiano-777.github.io/couple-playground/#recipe-${recipe.id}`, providerUrl: '', ingredients: recipe.ingredients.map(item => `${item.quantity} ${item.name}`).join('\n'), instructions: recipe.steps.map((step, index) => `${index + 1}. ${step}`).join('\n'), category: 'Dinner', mainIngredients: recipe.ingredients.filter(item => item.main).map(item => item.name), aliases: Object.fromEntries(recipe.ingredients.map(item => [item.name.toLowerCase(), item.aliases])), servings: 2, prepMinutes: recipe.prepMinutes, cookMinutes: recipe.cookMinutes, review: recipe.review };
  },
};
export function matchesRecipeIngredient(recipe: DiscoveryRecipe, need: Need, offer: Offer) {
  return offerMatchesIngredient(need, offer) || (recipe.aliases?.[need.name.toLowerCase()] ?? []).some(name => offerMatchesIngredient({ ...need, name }, offer));
}
// Only explicit equivalences: no partial matching or inferred prices.
const candidates = ['chicken breast', 'potatoes', 'beef mince', 'salmon', 'mushrooms', 'tomatoes', 'carrots', 'pasta', 'rice'];
export async function discoverRecipes(offers: Offer[], today: string, provider: RecipeProvider, signal: AbortSignal) {
  const active = offers.filter(o => o.valid_from <= today && o.valid_to >= today && o.price_cents > 0 && !hasPriceCondition(o));
  const matchingOffers = indexIngredientOffers(active);
  const terms = (provider.terms ?? candidates).filter(name => isMainIngredient(name) && matchingOffers(name).length > 0);
  const ids = [...new Set((await Promise.all(terms.map(term => provider.search(term, signal)))).flat())];
  // Provider results are checked against active offers before display.
  const results: {recipe: DiscoveryRecipe; matched: Offer[]; alternatives: Offer[]; saving: number; mainMatches: number; discountedMainMatches: number}[] = [];
  for (const id of ids) {
    signal.throwIfAborted();
    const recipe = await provider.detail(id, signal);
    if (!recipe || isRestrictedOffer(recipe.ingredients) || /\b(?:wine|beer|rum|vodka|whisky|sherry|brandy|alcohol|wein|bier|likör)\b/i.test(recipe.ingredients) || /^(?:side|starter|breakfast|dessert|miscellaneous|sauce|dip)$/i.test(recipe.category)) continue;
    const needs = recipeNeeds({recipe_ingredients:recipe.ingredients, recipe_servings:null}, 2);
    const matches = (need: Need, offer: Offer) => matchesRecipeIngredient(recipe, need, offer);
    const optionsByNeed = needs.map(need => matchingOffers(need.name, recipe.aliases?.[need.name.toLowerCase()]));
    const matched = optionsByNeed.flatMap(options => {
      const offer = options.find(o => o.regular_price_cents !== null && o.regular_price_cents > o.price_cents) ?? options[0];
      return offer ? [offer] : [];
    });
    const alternatives = [...new Map(optionsByNeed.flat().map(offer => [offer.id, offer])).values()];
    const isMain = (name: string) => recipe.mainIngredients ? recipe.mainIngredients.some(value => value.toLowerCase() === name.toLowerCase()) : isMainIngredient(name);
    if (!needs.some(need => isMain(need.name) && matched.some(o => matches(need,o)))) continue;
    const unique = [...new Map(matched.map(o => [o.id,o])).values()];
    const saving = unique.reduce((sum,o) => sum + (o.regular_price_cents && o.regular_price_cents > o.price_cents ? o.regular_price_cents-o.price_cents : 0), 0);
    const mainMatches = needs.filter(need => isMain(need.name) && unique.some(offer => matches(need, offer))).length;
    const discountedMainMatches = needs.filter(need => isMain(need.name) && alternatives.some(offer => matches(need, offer) && offer.regular_price_cents !== null && offer.regular_price_cents > offer.price_cents)).length;
    results.push({recipe,matched:unique,alternatives,saving,mainMatches,discountedMainMatches});
  }
  return results.sort((a,b) => b.discountedMainMatches-a.discountedMainMatches || b.mainMatches-a.mainMatches || b.matched.length-a.matched.length || b.saving-a.saving);
}
