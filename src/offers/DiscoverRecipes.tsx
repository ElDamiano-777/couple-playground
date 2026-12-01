import { useEffect, useRef, useState } from 'react';
import type { Draft, FolderEntry } from '../collections/useFolderEntries';
import type { MealPlanState } from '../meals/useMealPlan';
import { localDate, monday } from '../meals/useMealPlan';
import type { PurchaseChange, SharedShoppingState } from '../shared/useSharedShopping';
import { euro, storeNames } from '../../supabase/functions/_shared/offerMatching';
import { discoverRecipes, togetherProvider, type DiscoveryRecipe } from './recipeProvider';
import { purchaseLine, recipeNeeds } from './purchasePlan';
import { offerWeek, type Offer } from './useOffers';
import placeholder from './recipe-placeholder.svg';

type Result = Awaited<ReturnType<typeof discoverRecipes>>[number];
export default function DiscoverRecipes({ offers, shopping, meals, recipes, save, preview }: {
  offers: Offer[]; shopping: SharedShoppingState; meals: MealPlanState; recipes: FolderEntry[];
  save: (draft: Partial<Draft>) => Promise<FolderEntry | null>; preview: (changes: PurchaseChange[]) => void;
}) {
  const [results,setResults] = useState<Result[] | null>(null);
  const [loading,setLoading] = useState(false); const [error,setError] = useState('');
  const [opened,setOpened] = useState<string | null>(null); const [home,setHome] = useState<Record<string,boolean>>({});
  const [servings,setServings] = useState(2);
  const [day,setDay] = useState(''); const [busy,setBusy] = useState(false); const [notice,setNotice] = useState('');
  const abort = useRef<AbortController | null>(null);
  const today = offerWeek().today;
  const activeOffers = offers.filter(offer => offer.valid_from <= today && offer.valid_to >= today);
  useEffect(() => {
    const controller = new AbortController();
    abort.current = controller;
    setLoading(true); setError('');
    void discoverRecipes(offers, today, togetherProvider, controller.signal)
      .then(found => { if (!controller.signal.aborted) setResults(found); })
      .catch(() => { if (!controller.signal.aborted) setError('Recipe discovery is unavailable. Please try again.'); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [offers, today]);
  async function search() {
    if (loading) return; abort.current?.abort(); const controller = new AbortController(); abort.current = controller;
    setLoading(true); setError(''); try { setResults(await discoverRecipes(offers, offerWeek().today, togetherProvider, controller.signal)); }
    catch { if (!controller.signal.aborted) setError('Recipe discovery is unavailable. Please try again.'); }
    finally { if (!controller.signal.aborted) setLoading(false); }
  }
  async function saveRecipe(recipe: DiscoveryRecipe) {
    const existing = recipes.find(row => row.recipe_source_url === recipe.source);
    if (existing) return existing;
    return save({title:recipe.title, notes:'Together original recipe · Beta; not cooking-tested.', recipe_source_url:recipe.source, recipe_servings:String(recipe.servings ?? 2), preparation_minutes:String((recipe.prepMinutes ?? 0) + (recipe.cookMinutes ?? 0)), recipe_ingredients:recipe.ingredients, recipe_instructions:recipe.instructions});
  }
  async function saveAction(recipe: DiscoveryRecipe, plan: boolean) {
    if (busy || (plan && !day)) return;
    setBusy(true); setNotice(''); setError('');
    try {
      const saved = await saveRecipe(recipe);
      if (!saved) { setError('Could not save this recipe. Please try again.'); return; }
      if (plan) { const date = new Date(`${day}T12:00:00`); const ok = await meals.addRecipeDinner(saved.id, monday(date), (date.getDay()+6)%7); if (!ok) { setError('Recipe saved, but dinner could not be planned.'); return; } }
      setNotice(plan ? 'Recipe saved and dinner planned.' : 'Recipe saved to your shared collection.');
    } finally { setBusy(false); }
  }
  // Chickpea quantities are drained weights; package weights may include liquid.
  function pricedNeed(need: ReturnType<typeof recipeNeeds>[number]) {
    return need.name.toLowerCase() === 'chickpeas' ? { ...need, amount: null } : need;
  }
  function review(recipe: DiscoveryRecipe) {
    const needs = recipeNeeds({recipe_ingredients:recipe.ingredients,recipe_servings:String(recipe.servings ?? 2)}, servings).filter((_,index)=>!home[`${recipe.id}:${index}`]);
    preview(needs.map(need => ({name:need.name,notes:need.text,plan:purchaseLine(pricedNeed(need),activeOffers,today,recipe.aliases?.[need.name.toLowerCase()]).plan})));
  }
  return <section className="offer-recipes discover-recipes" aria-labelledby="discover-recipes-title">
    <h2 className="offer-heading" id="discover-recipes-title">Discover new recipes <small>Beta</small></h2>
    <p>Together original recipes · Cooking times are estimates; recipes have not yet been cooking-tested.</p>
    <button type="button" className="text-action" disabled={loading || !offers.length} onClick={() => void search()}>{loading ? 'Finding recipes…' : 'Refresh dinner ideas'}</button>
    {error && <p role="alert">{error}</p>}{notice && <p role="status">{notice}</p>}
    {results && !results.length && <p className="home-empty">No matching dinner recipes are available right now.</p>}
    {results?.map(({recipe,matched,saving}) => {
      const needs = recipeNeeds({recipe_ingredients:recipe.ingredients,recipe_servings:String(recipe.servings ?? 2)}, servings);
      return <details className="offer-recipe" key={recipe.id} open={opened === recipe.id} onToggle={event=>{if(event.currentTarget.open){setOpened(recipe.id);setServings(2);}}}>
        <summary><img className="offer-recipe-photo" src={recipe.photo || placeholder} alt={recipe.photo ? "" : "Photo placeholder"} loading="lazy"/><strong>{recipe.title}</strong><span>On offer: {matched.map(o=>`${o.title} (${storeNames[o.store]}, ${euro(o.price_cents)}, until ${o.valid_to})`).join(' · ')}</span><small>{saving ? `Up to ${euro(saving)} verified savings for one of each matched pack` : 'No verified savings available'}</small></summary>
        <p>Photo placeholder · Estimated prep {recipe.prepMinutes} min · Cook {recipe.cookMinutes} min · Beta, not cooking-tested.</p>
        <label>Servings <input type="number" min="1" max="24" value={servings} onChange={event=>setServings(Math.max(1,Math.min(24,Number(event.target.value)||1)))} /></label>
        <ul>{needs.map((need,index)=>{const line=purchaseLine(pricedNeed(need),activeOffers,today,recipe.aliases?.[need.name.toLowerCase()]);return <li key={index}><label><input type="checkbox" checked={!!home[`${recipe.id}:${index}`]} onChange={event=>setHome({...home,[`${recipe.id}:${index}`]:event.target.checked})} /> Already at home</label> {need.text} {need.name}{line.plan.packs.map(pack=><small key={pack.offerId}> · {pack.count} × {pack.quantity} · {storeNames[pack.store]} · {euro(pack.price)} · until {pack.to}</small>)}{line.cents !== null && <small> · Package cost {euro(line.cents)}{line.usedCents !== null ? ` · estimated used ${euro(line.usedCents)}` : ''}</small>}{line.cents === null && <small> · Cost unknown</small>}</li>})}</ul>
        <h3>Instructions</h3><p style={{whiteSpace:'pre-wrap'}}>{recipe.instructions}</p><p>Keep raw meat and fish separate from other food. Wash hands and utensils after handling them.</p>
        <div className="offer-recipe-actions"><button type="button" disabled={!shopping.household || busy} onClick={()=>review(recipe)}>Select ingredients</button><button type="button" disabled={!shopping.household || busy} onClick={()=>void saveAction(recipe,false)}>Save recipe</button><label>Dinner date <input type="date" min={localDate(new Date())} value={day} onChange={event=>setDay(event.target.value)} /></label><button type="button" disabled={!shopping.household || busy || !day} onClick={()=>void saveAction(recipe,true)}>Save & plan dinner</button></div>
      </details>;
    })}
  </section>;
}
