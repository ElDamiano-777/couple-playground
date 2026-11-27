import { useMemo, useState } from 'react';
import type { FolderEntry } from '../collections/useFolderEntries';
import type { PurchaseChange } from '../shared/useSharedShopping';
import { euro } from '../../supabase/functions/_shared/offerMatching';
import { combineNeeds, packLabel, purchaseLine, recipeNeeds, type Need } from './purchasePlan';
import { offerWeek, type Offer, type OfferMatch } from './useOffers';

export default function RecipeRecommendations({ recipes, offers, matches, loading, canShop, preview }: {
  recipes: FolderEntry[];
  offers: Offer[];
  matches: OfferMatch[];
  loading: boolean;
  canShop: boolean;
  preview: (entries: PurchaseChange[]) => void;
}) {
  const [portions, setPortions] = useState(2);
  const [atHome, setAtHome] = useState<Record<string, boolean>>({});
  const [chosen, setChosen] = useState<Record<string, boolean>>({});
  const today = offerWeek().today;
  const recommendations = useMemo(() => recipes.map(recipe => {
    const ingredients = recipeNeeds(recipe, portions);
    const needs = ingredients.filter((_, index) => !atHome[`${recipe.id}:${index}`]);
    const lines = combineNeeds(needs).map(need => purchaseLine(need, offers, today));
    const available = lines.filter(line => line.plan.packs.length).length;
    const missing = lines.filter(line => line.cents === null).length;
    const total = lines.reduce((sum, line) => sum + (line.cents ?? 0), 0);
    return { recipe, ingredients, needs, lines, available, missing, total };
  }).filter(result => result.ingredients.length)
    .sort((a, b) => (Number(!a.available) - Number(!b.available)) || Number(!!a.missing) - Number(!!b.missing) || (a.missing ? b.available - a.available : a.total - b.total)),
  [recipes, portions, atHome, offers, today]);
  const selectedNeeds = recommendations.flatMap(result => chosen[result.recipe.id] ? result.needs : []);
  function open(needs: Need[]) {
    preview(combineNeeds(needs).map(need => {
      const { plan } = purchaseLine(need, offers, today);
      const choices = plan.packs.map(pack => matches.filter(match => match.confidence === 'sure' && match.offer.id === pack.offerId));
      const candidate = choices[0]?.[0]?.favorite.id;
      const favoriteId = candidate && choices.every(rows => rows.length === 1 && rows[0].favorite.id === candidate) ? candidate : undefined;
      return { favoriteId, name: Array.from(need.name).slice(0, 200).join(''), notes: need.text, plan };
    }));
  }
  const estimated = recommendations.some(result => result.available < result.lines.length);
  return <section className="offer-recipes" aria-labelledby="offer-recipes-title">
    <h2 className="offer-heading" id="offer-recipes-title">Passende Rezepte dieser Woche</h2>
    {loading ? <p>Rezepte werden geladen…</p> : !recommendations.length ? <p className="home-empty">Keine gespeicherten Rezepte mit Zutaten.</p> : <>
      <label>Portionen <input type="number" min="1" max="24" value={portions} onChange={event => setPortions(Math.min(24, Math.max(1, Math.floor(Number(event.target.value) || 1))))} /></label>
      {estimated && <small> Sortierung mit Richtpreisen geschätzt. Unvollständige Beträge sind keine vergleichbaren Gesamtpreise.</small>}
      {recommendations.map(({ recipe, ingredients, needs, lines, available, missing, total }) => <details className="offer-recipe" key={recipe.id}>
        <summary><strong>{recipe.title}</strong> · {missing ? 'Preis unvollständig' : available < lines.length ? `${euro(total)} geschätzt` : euro(total)}<br /><small>{lines.filter(line => line.plan.packs.length && line.plan.packs.every(pack => pack.from <= today)).length} von {lines.length} mit heute gültigem Preis{lines.some(line => line.plan.packs.some(pack => pack.from > today)) ? ' · Einkauf teilweise später' : ''}</small></summary>
        <fieldset><legend>Haben wir schon</legend>{ingredients.map((ingredient, index) => {
          const id = `${recipe.id}:${index}`;
          return <label key={id}><input type="checkbox" checked={!!atHome[id]} onChange={event => setAtHome({ ...atHome, [id]: event.target.checked })} /> {ingredient.text} {ingredient.name}</label>;
        })}</fieldset>
        <ul>{lines.map(({ need, plan, cents }, index) => <li key={index}><strong>{need.name}</strong>{plan.packs.length
          ? plan.packs.map(pack => <div key={pack.offerId}>{packLabel(pack, today)}</div>)
          : <div>{cents === null ? 'Menge oder Preis unklar' : `${euro(cents)} Richtpreis`}</div>}</li>)}</ul>
        <label><input type="checkbox" checked={!!chosen[recipe.id]} onChange={event => setChosen({ ...chosen, [recipe.id]: event.target.checked })} /> Für gemeinsamen Einkauf auswählen</label>
        <button type="button" className="text-action" disabled={!canShop || !needs.length} onClick={() => open(needs)}>Einkauf prüfen</button>
      </details>)}
      {selectedNeeds.length > 0 && <button type="button" className="primary" disabled={!canShop} onClick={() => open(selectedNeeds)}>Ausgewählte Rezepte gemeinsam prüfen</button>}
    </>}
  </section>;
}
