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
  const [atHome, setAtHome] = useState<Record<string, boolean>>({});
  const [chosen, setChosen] = useState<Record<string, boolean>>({});
  const [mealDates, setMealDates] = useState<Record<string, string>>({});
  const [planned, setPlanned] = useState<Record<string, string>>({});
  const today = offerWeek().today;
  const dates = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(`${today}T12:00:00`);
    date.setDate(date.getDate() + index);
    return { date: localDate(date), label: date.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'numeric' }) };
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
    const missing = lines.filter(line => line.cents === null).length;
    const total = lines.reduce((sum, line) => sum + (line.cents ?? 0), 0);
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
    <h2 className="offer-heading" id="offer-recipes-title">Passende Rezepte dieser Woche</h2>
    {meals.error && <p role="alert">{meals.error}</p>}
    {loading ? <p>Rezepte werden geladen…</p> : !recommendations.length ? <p className="home-empty">Für eure gespeicherten Rezepte sind gerade keine passenden Packungsangebote berechenbar.</p> : <>
      <label>Portionen <input type="number" min="1" max="24" value={portions} onChange={event => setPortions(Math.min(24, Math.max(1, Math.floor(Number(event.target.value) || 1))))} /></label>
      {recommendations.map(({ recipe, ingredients, needs, lines, offersUsed, unpricedOffers, missing, total, saving, comparable, earliest }) => {
        const selected = mealDates[recipe.id] || '';
        const reasons = [
          ...offersUsed.map(pack => `${pack.title} (${storeNames[pack.store]})`),
          ...unpricedOffers.map(offer => `${offer.title} (${storeNames[offer.store]}, Packungsbedarf unklar)`),
        ];
        const coverage = lines.filter(line => line.plan.packs.length).length;
        const steps = instructionSteps(recipe.recipe_instructions || '');
        const fullComparison = missing === 0 && coverage === lines.length && comparable === offersUsed.length;
        return <details className="offer-recipe" key={recipe.id}>
          <summary>
            <strong>{recipe.title}</strong>
            <span className="offer-recipe-reasons">Im Angebot: {[...new Set(reasons)].join(', ')}</span>
            <span className="offer-recipe-saving">{missing ? total > 0 ? `≈ ${euro(total)} für bekannte Zutaten · ${missing} ohne Preis` : 'Einkaufspreis noch offen'
              : coverage < lines.length ? `≈ ${euro(total)} für ${portions} Portionen` : `${euro(total)} für ${portions} Portionen`}</span>
            <small>{saving > 0 ? fullComparison ? `${euro(saving)} günstiger als ${euro(total + saving)} zum Vergleichspreis` : `${euro(saving)} günstiger für die Angebotspackungen mit belegtem Vergleichspreis` : 'Keine belegbare Ersparnis'}{earliest > today ? ` · Einkauf teilweise ab ${earliest}` : ''}</small>
          </summary>
          <ul>{lines.map(({ need, plan, cents }, index) => <li key={index}><strong>{need.name}</strong>{plan.packs.length
            ? plan.packs.map(pack => <div key={pack.offerId}>{packLabel(pack, today)}{pack.regular && pack.regular > pack.price ? ` · vorher ${euro(pack.regular)} je Packung` : ''}</div>)
            : <div>{cents === null ? 'Menge oder Preis unklar' : `${euro(cents)} Richtpreis`}</div>}</li>)}</ul>
          {unpricedOffers.length > 0 && <p>Weitere passende Angebote können erst eingerechnet werden, wenn Menge und Packung zusammenpassen.</p>}
          {steps.length > 0 && <details><summary>Zubereitung</summary><ol>{steps.map((step, index) => <li key={index}>{step}</li>)}</ol></details>}
          <fieldset><legend>Haben wir schon</legend>{ingredients.map((ingredient, index) => {
            const id = `${recipe.id}:${index}`;
            return <label key={id}><input type="checkbox" checked={!!atHome[id]} onChange={event => setAtHome({ ...atHome, [id]: event.target.checked })} /> {ingredient.text} {ingredient.name}</label>;
          })}</fieldset>
          <small>{coverage} von {lines.length} Zutaten mit Angebotspreis{saving > 0 && comparable < offersUsed.length ? ` · Vergleichspreis für ${comparable} von ${offersUsed.length} Angeboten` : ''}</small>
          <div className="offer-recipe-actions">
            <button type="button" className="primary" disabled={!shopping.household || shopping.busy} onClick={() => addRecipe(needs)}>Auf die Einkaufsliste</button>
            <select aria-label={`Wochentag für ${recipe.title}`} value={selected} onChange={event => setMealDates({ ...mealDates, [recipe.id]: event.target.value })}>
              <option value="">Wochentag auswählen</option>{dates.map(day => <option disabled={day.date < earliest} value={day.date} key={day.date}>{day.label}</option>)}
            </select>
            <button type="button" className="text-action" disabled={!shopping.household || meals.busy || !selected || selected < earliest || planned[recipe.id] === selected} onClick={() => void planRecipe(recipe, selected)}>Im Wochenplan speichern</button>
            {planned[recipe.id] && <small role="status">Eingeplant für {dates.find(day => day.date === planned[recipe.id])?.label}</small>}
          </div>
          <label><input type="checkbox" checked={!!chosen[recipe.id]} onChange={event => setChosen({ ...chosen, [recipe.id]: event.target.checked })} /> Für gemeinsamen Einkauf auswählen</label>
        </details>;
      })}
      {selectedNeeds.length > 0 && <button type="button" className="primary" disabled={!shopping.household} onClick={() => preview(entries(selectedNeeds))}>Ausgewählte Rezepte gemeinsam prüfen</button>}
    </>}
  </section>;
}
