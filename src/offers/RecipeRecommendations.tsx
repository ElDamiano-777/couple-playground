import { useMemo, useState } from 'react';
import { instructionSteps } from '../collections/recipeDetails';
import type { FolderEntry } from '../collections/useFolderEntries';
import type { PurchaseChange, SharedShoppingState } from '../shared/useSharedShopping';
import { localDate, monday, type MealPlanState } from '../meals/useMealPlan';
import { euro, storeNames } from '../../supabase/functions/_shared/offerMatching';
import { combineNeeds, hasPriceCondition, offerMatchesIngredient, packLabel, productKey, purchaseLine, recipeNeeds, type Need } from './purchasePlan';
import { offerWeek, type Offer, type OfferMatch } from './useOffers';

export default function RecipeRecommendations({ recipes, offers, matches, loading, meals, shopping, preview }: {
  recipes: FolderEntry[];
  offers: Offer[];
  matches: OfferMatch[];
  loading: boolean;
  meals: MealPlanState;
  shopping: SharedShoppingState;
  preview: (entries: PurchaseChange[]) => void;
}) {
  const [portions, setPortions] = useState(2);
  const [showAll, setShowAll] = useState(false);
  const [atHome, setAtHome] = useState<Record<string, boolean>>({});
  const [chosen, setChosen] = useState<Record<string, boolean>>({});
  const [mealDates, setMealDates] = useState<Record<string, string>>({});
  const [planned, setPlanned] = useState<Record<string, string>>({});
  const today = offerWeek().today;
  const dates = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(`${today}T12:00:00`);
    date.setDate(date.getDate() + index);
    return { date: localDate(date), label: date.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'numeric' }) };
  });
  const recommendations = useMemo(() => recipes.map(recipe => {
    const ingredients = recipeNeeds(recipe, portions);
    const needs = ingredients.filter((_, index) => !atHome[`${recipe.id}:${index}`]);
    const lines = combineNeeds(needs).map(need => purchaseLine(need, offers, today));
    const offersUsed = lines.flatMap(line => line.plan.packs);
    const unpricedOffers = lines.flatMap(line => {
      if (line.plan.packs.length) return [];
      const match = offers.find(offer => offer.valid_to >= today && !hasPriceCondition(offer) && offerMatchesIngredient(line.need, offer));
      return match ? [match] : [];
    });
    const missing = lines.filter(line => !line.plan.packs.length).length;
    const total = lines.reduce((sum, line) => sum + (line.plan.packs.length ? (line.cents ?? 0) : 0), 0);
    const saving = lines.reduce((sum, line) => sum + line.saving, 0);
    const comparable = lines.reduce((sum, line) => sum + line.comparable, 0);
    const earliest = offersUsed.reduce((date, pack) => pack.from > date ? pack.from : date, today);
    return { recipe, ingredients, needs, lines, offersUsed, unpricedOffers, missing, total, saving, comparable, earliest };
  }).filter(result => result.offersUsed.length > 0 || result.unpricedOffers.length > 0)
    .sort((a, b) => Number(!a.offersUsed.length) - Number(!b.offersUsed.length) || Number(!!a.missing) - Number(!!b.missing) || (a.missing ? b.offersUsed.length - a.offersUsed.length : a.total - b.total)),
  [recipes, portions, atHome, offers, today]);
  const selectedNeeds = recommendations.flatMap(result => chosen[result.recipe.id] ? result.needs : []);
  function entries(needs: Need[]) {
    return combineNeeds(needs).map(need => {
      const { plan } = purchaseLine(need, offers, today);
      const choices = plan.packs.map(pack => matches.filter(match => match.confidence === 'sure' && match.offer.id === pack.offerId));
      const candidate = choices[0]?.[0]?.favorite.id;
      const favoriteId = candidate && choices.every(rows => rows.length === 1 && rows[0].favorite.id === candidate) ? candidate : undefined;
      return { favoriteId, name: Array.from(need.name).slice(0, 200).join(''), notes: need.text, plan };
    });
  }
  function addRecipe(needs: Need[]) {
    const changes = entries(needs);
    const names = new Set(changes.map(entry => productKey(entry.name)));
    const existing = shopping.items.some(item => !item.bought && item.category === 'Home' &&
      (names.has(productKey(item.name)) || changes.some(entry => !!entry.favoriteId && entry.favoriteId === item.favorite_id)));
    if (existing || names.size !== changes.length || changes.some(entry => !entry.plan.need)) {
      preview(changes);
      return;
    }
    void shopping.savePurchasePreview(changes);
  }
  async function planRecipe(recipe: FolderEntry, selected: string) {
    if (!selected) return;
    const day = new Date(`${selected}T12:00:00`);
    const saved = await meals.addRecipeDinner(recipe.id, monday(day), (day.getDay() + 6) % 7);
    if (saved) setPlanned(previous => ({ ...previous, [recipe.id]: selected }));
  }
  return <section className="offer-recipes" aria-labelledby="offer-recipes-title">
    <h2 className="offer-heading" id="offer-recipes-title">Cook & save this week</h2>
    {meals.error && <p role="alert">{meals.error}</p>}
    {loading ? <p>Loading recipes…</p> : !recommendations.length ? <p className="home-empty">No matching recipe offers right now.</p> : <>
      <label>Servings <input type="number" min="1" max="24" value={portions} onChange={event => setPortions(Math.min(24, Math.max(1, Math.floor(Number(event.target.value) || 1))))} /></label>
      {(showAll ? recommendations : recommendations.slice(0, 2)).map(({ recipe, ingredients, needs, lines, offersUsed, unpricedOffers, missing, total, saving, comparable, earliest }) => {
        const selected = mealDates[recipe.id] || '';
        const reasons = [
          ...offersUsed.map(pack => `${pack.title} (${storeNames[pack.store]})`),
          ...unpricedOffers.map(offer => `${offer.title} (${storeNames[offer.store]}, pack size unclear)`),
        ];
        const coverage = lines.filter(line => line.plan.packs.length).length;
        const steps = instructionSteps(recipe.recipe_instructions || '');
        const fullComparison = missing === 0 && coverage === lines.length && comparable === offersUsed.length;
        return <details className="offer-recipe" key={recipe.id}>
          <summary>
            {(recipe.recipe_photo || recipe.recipe_image_url) && <img className="offer-recipe-photo" src={recipe.recipe_photo || recipe.recipe_image_url || undefined} alt="" loading="lazy" />}<strong>{recipe.title}</strong>
            <span className="offer-recipe-reasons">On offer: {[...new Set(reasons)].join(', ')}</span>
            <span className="offer-recipe-saving">{missing ? total > 0 ? `≈ ${euro(total)} for known ingredients · ${missing} without verified prices` : 'Cost unknown'
              : coverage < lines.length ? `≈ ${euro(total)} für ${portions} Servings` : `${euro(total)} für ${portions} Servings`}</span>
            <small>{saving > 0 ? fullComparison ? `${euro(saving)} saved compared with ${euro(total + saving)} regular prices` : `${euro(saving)} saved on packs with verified regular prices` : 'No verified savings'}{earliest > today ? ` · Some offers start ${earliest}` : ''}</small>
          </summary>
          <ul>{lines.map(({ need, plan, cents }, index) => <li key={index}><strong>{need.name}</strong>{plan.packs.length
            ? plan.packs.map(pack => <div key={pack.offerId}>{packLabel(pack, today)}{pack.regular && pack.regular > pack.price ? ` · regular ${euro(pack.regular)} per pack` : ''}</div>)
            : <div>{cents === null ? 'Quantity or price unknown' : `${euro(cents)} estimate`}</div>}</li>)}</ul>
          {unpricedOffers.length > 0 && <p>Other offers need matching quantities before they can be included.</p>}
          {steps.length > 0 && <details><summary>Instructions</summary><ol>{steps.map((step, index) => <li key={index}>{step}</li>)}</ol></details>}
          <fieldset><legend>Already at home</legend>{ingredients.map((ingredient, index) => {
            const id = `${recipe.id}:${index}`;
            return <label key={id}><input type="checkbox" checked={!!atHome[id]} onChange={event => setAtHome({ ...atHome, [id]: event.target.checked })} /> {ingredient.text} {ingredient.name}</label>;
          })}</fieldset>
          <small>{coverage} of {lines.length} ingredients have offer prices{saving > 0 && comparable < offersUsed.length ? ` · regular price available for ${comparable} of ${offersUsed.length} offers` : ''}</small>
          <div className="offer-recipe-actions">
            <button type="button" className="primary" disabled={!shopping.household || shopping.busy} onClick={() => addRecipe(needs)}>Add to shopping list</button>
            <select aria-label={`Day for ${recipe.title}`} value={selected} onChange={event => setMealDates({ ...mealDates, [recipe.id]: event.target.value })}>
              <option value="">Choose a day</option>{dates.map(day => <option disabled={day.date < earliest} value={day.date} key={day.date}>{day.label}</option>)}
            </select>
            <button type="button" className="text-action" disabled={!shopping.household || meals.busy || !selected || selected < earliest || planned[recipe.id] === selected} onClick={() => void planRecipe(recipe, selected)}>Plan dinner</button>
            {planned[recipe.id] && <small role="status">Planned for {dates.find(day => day.date === planned[recipe.id])?.label}</small>}
          </div>
          <label><input type="checkbox" checked={!!chosen[recipe.id]} onChange={event => setChosen({ ...chosen, [recipe.id]: event.target.checked })} /> Select for shared shopping</label>
        </details>;
      })}
      {recommendations.length > 2 && <button type="button" className="offer-more" onClick={() => setShowAll(!showAll)}>{showAll ? 'Show less' : 'View all recipes'}</button>}
      {selectedNeeds.length > 0 && <button type="button" className="primary" disabled={!shopping.household} onClick={() => preview(entries(selectedNeeds))}>Review selected recipes</button>}
    </>}
  </section>;
}
