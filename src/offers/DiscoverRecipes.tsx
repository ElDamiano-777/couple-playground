import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { Draft, FolderEntry } from '../collections/useFolderEntries';
import type { MealPlanState } from '../meals/useMealPlan';
import { localDate, monday } from '../meals/useMealPlan';
import type { PurchaseChange, SharedShoppingState } from '../shared/useSharedShopping';
import { ProductIllustration } from '../shared/ProductIllustration';
import { absoluteRecipeImage, catalogRecipeFor, recipeImage } from '../collections/catalogIdentity';
import { servingCount } from '../pricing/recipeCost';
import { recipeSourceUrl } from '../collections/recipeImport';
import { euro, storeNames } from '../../supabase/functions/_shared/offerMatching';
import { discoverRecipes, togetherProvider, matchesRecipeIngredient, type DiscoveryRecipe } from './recipeProvider';
import { hasPriceCondition, purchaseLine, recipeNeeds } from './purchasePlan';
import { offerWeek, type Offer } from './useOffers';

type Result = Awaited<ReturnType<typeof discoverRecipes>>[number];
type Need = ReturnType<typeof recipeNeeds>[number];
// Cooked beans are measured after draining; package weights may include liquid.
function pricedNeed(need: Need) { return /^(?:chickpeas|kidney beans)$/i.test(need.name) ? { ...need, amount: null } : need; }
function IngredientArt({name}: {name: string}) {
  const key = name.toLowerCase();
  if (key === 'salt') return <svg viewBox="0 0 32 32" aria-hidden="true"><path d="M11 5h10v4H11z" fill="#b6c0c2"/><path d="M10 9h12l2 18H8z" fill="#e9e9df"/><circle cx="13" cy="7" r=".8" fill="#555"/><circle cx="19" cy="7" r=".8" fill="#555"/></svg>;
  if (key === 'black pepper') return <svg viewBox="0 0 32 32" aria-hidden="true"><path d="M12 5h8l1 5-2 3 3 14H10l3-14-2-3z" fill="#805c4d"/><circle cx="16" cy="4" r="2" fill="#bb9b83"/><path d="M11 22h10" stroke="#ba9681" strokeWidth="2"/></svg>;
  if (/mushroom|champignon/.test(key)) return <svg viewBox="0 0 32 32" aria-hidden="true"><path d="M13 18h6l2 9H11z" fill="#ead5bc"/><path d="M4 17C4 3 28 3 28 17c-5 3-19 3-24 0Z" fill="#b7866f"/><path d="M8 14c2-5 5-7 9-7" fill="none" stroke="#e9c2a6" strokeWidth="2"/></svg>;
  if (/salmon|fish/.test(key)) return <ProductIllustration name="fish"/>;
  if (/spinach/.test(key)) return <svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 27C8 23 5 17 7 11 9 5 14 4 17 8c3-4 8-2 9 3 2 7-3 13-10 16Z" fill="#79a77e"/><path d="M16 26V9m0 12-5-5m5 3 5-6" fill="none" stroke="#c5dfb6" strokeWidth="1.5"/></svg>;
  if (/broccoli/.test(key)) return <svg viewBox="0 0 32 32" aria-hidden="true"><path d="M13 15h6l2 13H11z" fill="#91b779"/><circle cx="11" cy="13" r="7" fill="#7ba881"/><circle cx="21" cy="13" r="7" fill="#8ebc8d"/><circle cx="16" cy="9" r="7" fill="#9cc59b"/></svg>;
  if (/chickpea/.test(key)) return <svg viewBox="0 0 32 32" aria-hidden="true"><g fill="#d9bc86" stroke="#bf9c6d"><circle cx="10" cy="11" r="5"/><circle cx="21" cy="11" r="5"/><circle cx="16" cy="21" r="5"/><circle cx="26" cy="22" r="4"/><circle cx="6" cy="22" r="4"/></g></svg>;
  if (/tofu/.test(key)) return <svg viewBox="0 0 32 32" aria-hidden="true"><path d="m4 10 13-6 11 5-13 6z" fill="#f2e5cf"/><path d="m4 10 11 5v12L4 22z" fill="#d6c6ab"/><path d="m15 15 13-6v12l-13 6z" fill="#e9d8bd"/></svg>;
  return <ProductIllustration name={name}/>;
}
const filters = ['All','Quick dinners','Chicken','Beef','Pork','Fish','Pasta','Vegetarian','Asian','Oven dishes'] as const;
type RecipeFilter = typeof filters[number];
function matchesFilter(recipe: DiscoveryRecipe, filter: RecipeFilter) {
  const ingredients = (recipe.mainIngredients ?? []).join(' ').toLowerCase();
  switch (filter) {
    case 'All': return true;
    case 'Quick dinners': return (recipe.prepMinutes ?? 0) + (recipe.cookMinutes ?? 0) <= 35;
    case 'Chicken': return /chicken/.test(ingredients);
    case 'Beef': return /beef/.test(ingredients);
    case 'Pork': return /pork/.test(ingredients);
    case 'Fish': return /fish|salmon/.test(ingredients);
    case 'Pasta': return /pasta|noodles/.test(ingredients);
    case 'Vegetarian': return !/chicken|beef|pork|fish|salmon/.test(ingredients);
    case 'Asian': return /ginger|soy|curry/.test(`${recipe.title} ${recipe.ingredients}`.toLowerCase());
    case 'Oven dishes': return /oven/.test(recipe.instructions.toLowerCase());
  }
}
function offerDate(value: string) {
  const date = new Date(`${value}T12:00:00Z`);
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',timeZone:'UTC'}).format(date);
}
function OfferArt({offer, name}: {offer?: Offer; name: string}) {
  return <span className="discovery-ingredient-art"><IngredientArt name={name}/>{offer?.photo && <img src={offer.photo} alt="" loading="lazy" referrerPolicy="no-referrer" onError={event => { event.currentTarget.style.display = 'none'; }}/>}</span>;
}
function RecipeArt({recipe, large = false}: {recipe: DiscoveryRecipe; large?: boolean}) {
  return <div className={`discovery-art${large ? ' discovery-art-large' : ''}`}>
    {recipe.photo ? <img className="discovery-dish-photo" src={recipe.photo} alt={`Photo of ${recipe.title}`} loading={large ? 'eager' : 'lazy'} decoding="async" /> : <span>No photo available</span>}
  </div>;
}
export default function DiscoverRecipes({ offers, shopping, meals, recipes, save, preview }: {
  offers: Offer[]; shopping: SharedShoppingState; meals: MealPlanState; recipes: FolderEntry[];
  save: (draft: Partial<Draft>) => Promise<FolderEntry | null>; preview: (changes: PurchaseChange[]) => void;
}) {
  const [results,setResults] = useState<Result[] | null>(null);
  const [loading,setLoading] = useState(false); const [error,setError] = useState('');
  const [opened,setOpened] = useState<string | null>(null); const [selected,setSelected] = useState<Record<number,boolean>>({}); const [showSaved,setShowSaved] = useState(false);
  const [completedSteps,setCompletedSteps] = useState<Record<string,boolean>>({});
  const [servings,setServings] = useState(2); const [expanded,setExpanded] = useState(false);
  const [photoOpen,setPhotoOpen] = useState(false);
  const [filter,setFilter] = useState<RecipeFilter>('All');
  const [sort,setSort] = useState('recommended'); const [refreshVersion,setRefreshVersion] = useState(0);
  const [day,setDay] = useState(''); const [busy,setBusy] = useState(false); const [notice,setNotice] = useState('');
  const closeRef = useRef<HTMLButtonElement>(null); const opener = useRef<HTMLElement | null>(null);
  const photoButton = useRef<HTMLButtonElement>(null); const photoOpenRef = useRef(false);
  photoOpenRef.current = photoOpen;
  const abort = useRef<AbortController | null>(null);
  const today = offerWeek().today;
  const activeOffers = offers.filter(offer => offer.valid_from <= today && offer.valid_to >= today && offer.price_cents > 0 && !hasPriceCondition(offer));
  useEffect(() => {
    const controller = new AbortController(); abort.current = controller; setLoading(true); setError('');
    void discoverRecipes(offers, today, togetherProvider, controller.signal)
      .then(found => { if (!controller.signal.aborted) setResults(found); })
      .catch(() => { if (!controller.signal.aborted) setError('Recipe discovery is unavailable. Please try again.'); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [offers, today]);
  useEffect(() => { if (opened && !opened.startsWith('saved:') && results && !results.some(result => result.recipe.id === opened)) setOpened(null); }, [opened, results]);
  useEffect(() => { if (!opened) setPhotoOpen(false); }, [opened]);
  useEffect(() => {
    if (!opened) return;
    const previous = document.body.style.overflow; document.body.style.overflow = 'hidden'; closeRef.current?.focus();
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') { if (photoOpenRef.current) { setPhotoOpen(false); photoButton.current?.focus(); } else setOpened(null); } };
    document.addEventListener('keydown', onKey);
    return () => { document.body.style.overflow = previous; document.removeEventListener('keydown', onKey); opener.current?.focus(); };
  }, [opened]);
  async function search() {
    if (loading) return; abort.current?.abort(); const controller = new AbortController(); abort.current = controller;
    setLoading(true); setError(''); try { setResults(await discoverRecipes(offers, offerWeek().today, togetherProvider, controller.signal)); setRefreshVersion(value => value + 1); setExpanded(false); }
    catch { if (!controller.signal.aborted) setError('Recipe discovery is unavailable. Please try again.'); }
    finally { if (!controller.signal.aborted) setLoading(false); }
  }
  async function saveRecipe(recipe: DiscoveryRecipe) {
    const existing = recipes.find(row => `saved:${row.id}` === recipe.id || (!!recipe.source && row.recipe_source_url === recipe.source));
    if (existing) return existing;
    return save({title:recipe.title, notes:`Together original recipe · Beta; not cooking-tested. Estimated prep ${recipe.prepMinutes} min; cook ${recipe.cookMinutes} min.`, recipe_source_url:recipe.source, recipe_image_url:absoluteRecipeImage(recipe.photo), recipe_servings:recipe.servings ? String(recipe.servings) : '', preparation_minutes:String((recipe.prepMinutes ?? 0) + (recipe.cookMinutes ?? 0)), recipe_ingredients:recipe.ingredients, recipe_instructions:recipe.instructions});
  }
  async function saveAction(recipe: DiscoveryRecipe, plan: boolean) {
    if (busy || (plan && !day)) return;
    setBusy(true); setNotice(''); setError('');
    try {
      const saved = await saveRecipe(recipe);
      if (!saved) { setError('Could not save this recipe. Please try again.'); return; }
      if (plan) { const date = new Date(`${day}T12:00:00`); const ok = await meals.addRecipeDinner(saved.id, monday(date), (date.getDay()+6)%7); if (!ok) { setError('Recipe saved, but dinner could not be planned.'); return; } }
      setNotice(plan ? (recipe.id.startsWith('saved:') ? 'Dinner planned.' : 'Recipe saved and dinner planned.') : 'Recipe saved to your shared collection.');
    } finally { setBusy(false); }
  }
  function review(recipe: DiscoveryRecipe) {
    const needs = recipeNeeds({recipe_ingredients:recipe.ingredients,recipe_servings:recipe.servings ? String(recipe.servings) : null}, servings).filter((_,index)=>selected[index]);
    if (!shopping.household) { setError('Sign in to add ingredients to your shared shopping list.'); return; }
    setOpened(null);
    preview(needs.map(need => ({name:need.name,notes:need.text,selectedByUser:true,plan:purchaseLine(pricedNeed(need),activeOffers,today,recipe.aliases?.[need.name.toLowerCase()]).plan})));
  }
  const savedResults: Result[] = recipes.map(entry => {
    const catalog = catalogRecipeFor(entry);
    const useCatalogTimes = !!catalog && (entry.preparation_minutes === null || entry.preparation_minutes === undefined || entry.preparation_minutes === catalog.prepMinutes + catalog.cookMinutes);
    const item: DiscoveryRecipe = { id:`saved:${entry.id}`, title:entry.title, photo:recipeImage(entry), source:entry.recipe_source_url || '', providerUrl:'', ingredients:entry.recipe_ingredients || '', instructions:entry.recipe_instructions || '', category:'Dinner', servings:servingCount(entry.recipe_servings) ?? undefined, prepMinutes:useCatalogTimes ? catalog?.prepMinutes : entry.preparation_minutes ?? undefined, cookMinutes:useCatalogTimes ? catalog?.cookMinutes : undefined, mainIngredients:catalog?.ingredients.filter(i=>i.main).map(i=>i.name), review:catalog?.review, aliases:catalog ? Object.fromEntries(catalog.ingredients.map(i=>[i.name.toLowerCase(),i.aliases])) : undefined };
    const itemNeeds = recipeNeeds({recipe_ingredients:item.ingredients,recipe_servings:entry.recipe_servings}, 2);
    const alternatives = [...new Map(itemNeeds.flatMap(need => activeOffers.filter(offer => matchesRecipeIngredient(item,need,offer))).map(offer=>[offer.id,offer])).values()];
    const matched = [...new Map(itemNeeds.flatMap(need => { const offer=alternatives.find(row=>matchesRecipeIngredient(item,need,row)); return offer ? [[offer.id,offer] as const] : []; })).values()];
    const saving=matched.reduce((sum,offer)=>sum+(offer.regular_price_cents && offer.regular_price_cents>offer.price_cents ? offer.regular_price_cents-offer.price_cents : 0),0);
    return {recipe:item,matched,alternatives,saving,mainMatches:0,discountedMainMatches:0};
  });
  const current = [...(results ?? []), ...savedResults].find(result => result.recipe.id === opened);
  const recipe = current?.recipe;
  const savedEntry = recipe?.id.startsWith('saved:') ? recipes.find(row => `saved:${row.id}` === recipe.id) : undefined;
  const originalLink = savedEntry?.recipe_source_url ? recipeSourceUrl(savedEntry.recipe_source_url) : null;
  const needs = recipe ? recipeNeeds({recipe_ingredients:recipe.ingredients,recipe_servings:recipe.servings ? String(recipe.servings) : null}, servings) : [];
  const lines = needs.map((need,index) => {
    const line = purchaseLine(pricedNeed(need),activeOffers,today,recipe?.aliases?.[need.name.toLowerCase()]);
    const matched = current?.matched.find(offer => matchesRecipeIngredient(recipe!,need,offer));
    const otherStores = (current?.alternatives ?? []).filter(offer => matchesRecipeIngredient(recipe!,need,offer) && offer.store !== matched?.store && !line.plan.packs.some(pack => pack.offerId === offer.id));
    return {need,index,line,matched,otherStores,chosen:!!selected[index]};
  });
  const required = lines; const shoppingLines = lines.filter(line => line.chosen);
  const priced = required.filter(line => line.line.cents !== null);
  const total = priced.reduce((sum,line) => sum + (line.line.cents ?? 0),0);
  const used = priced.reduce((sum,line) => sum + (line.line.usedCents ?? 0),0);
  const saving = priced.reduce((sum,line) => sum + line.line.saving,0);
  const selectedPriced = shoppingLines.filter(line => line.line.cents !== null);
  const selectedCost = selectedPriced.reduce((sum,line)=>sum+(line.line.cents ?? 0),0);
  const steps = recipe?.instructions.split('\n').filter(Boolean) ?? [];
  const completed = steps.filter((_,index)=>completedSteps[`${recipe?.id}:${index}`]).length;
  const filtered = (results ?? []).filter(result => matchesFilter(result.recipe,filter)).sort((a,b) => {
    const time = (item: Result) => (item.recipe.prepMinutes ?? 0) + (item.recipe.cookMinutes ?? 0);
    const comparison = sort === 'quickest' ? time(a)-time(b) : sort === 'offers' ? b.matched.length-a.matched.length : sort === 'savings' ? b.saving-a.saving : b.discountedMainMatches-a.discountedMainMatches || b.mainMatches-a.mainMatches || b.matched.length-a.matched.length;
    const tie = (item: Result) => ([...item.recipe.id].reduce((n,c)=>((n*31+c.charCodeAt(0))>>>0),0) ^ Math.imul(refreshVersion,2654435761)) >>> 0;
    return comparison || b.mainMatches-a.mainMatches || tie(a)-tie(b);
  });
  const visible = expanded ? filtered : filtered.slice(0, Math.min(4, filtered.length)).map((_,index) => filtered[(index + refreshVersion * 4) % filtered.length]);
  return <section className="offer-recipes discover-recipes" aria-labelledby="discover-recipes-title">
    <div className="discovery-heading"><div><h2 className="offer-heading" id="discover-recipes-title">Discover new recipes <small>Beta</small></h2><p>Dinner ideas inspired by this week’s offers.</p></div><button type="button" className="discovery-refresh" disabled={loading || !offers.length} onClick={() => void search()}>{loading ? 'Finding…' : '↻ Refresh ideas'}</button></div>
    {error && !opened && <p role="alert">{error}</p>}{notice && !opened && <p role="status">{notice}</p>}
    {results && !results.length && <p className="home-empty">No matching dinner recipes are available right now.</p>}
    <div className="discovery-filters" aria-label="Recipe filters">{filters.map(item=><button type="button" key={item} aria-pressed={filter===item} onClick={()=>{setFilter(item);setExpanded(false);setRefreshVersion(0);}}>{item}</button>)}</div>
    <label className="discovery-sort">Sort <select value={sort} onChange={event=>{setSort(event.target.value);setRefreshVersion(0);}}><option value="recommended">Recommended</option><option value="savings">Best savings</option><option value="offers">Most ingredients on offer</option><option value="quickest">Quickest dinners</option></select></label>
    {!!results?.length && !filtered.length && <p className="home-empty">No matching recipes in this category right now.</p>}
    <div className="discovery-grid">{visible.map(({recipe: item,matched,alternatives,saving: discount}) => <button type="button" className="discovery-card" key={item.id} onClick={event => { opener.current = event.currentTarget; setServings(2); setDay(''); setNotice(''); setError(''); setSelected({}); setOpened(item.id); }}>
      <RecipeArt recipe={item}/><span className="discovery-card-copy"><strong>{item.title}</strong><small>◷ {(item.prepMinutes ?? 0)+(item.cookMinutes ?? 0)} min · {matched.length} on offer</small><span className="discovery-stores">{[...new Set(alternatives.map(o=>storeNames[o.store]))].join(' · ')}</span>{discount > 0 && <span className="discovery-saving" aria-label={`Save up to ${euro(discount)} on one of each matched offer pack`}>Save up to {euro(discount)}</span>}</span>
    </button>)}</div>
    {filtered.length > 4 && <button className="discovery-show-more" type="button" onClick={() => setExpanded(!expanded)}>{expanded ? 'Show less' : `Show more (${filtered.length - 4})`}</button>}
    <section className="offer-recipes" aria-labelledby="saved-recipes-title"><h2 className="offer-heading" id="saved-recipes-title">From your recipes</h2>{!savedResults.length ? <p className="home-empty">No saved recipes yet.</p> : <><div className="discovery-grid">{(showSaved ? savedResults : savedResults.slice(0,4)).map(({recipe:item,alternatives,saving:discount})=><button type="button" className="discovery-card" key={item.id} onClick={event=>{opener.current=event.currentTarget;setServings(item.servings ?? 2);setDay('');setNotice('');setError('');setSelected({});setOpened(item.id);}}><RecipeArt recipe={item}/><span className="discovery-card-copy"><strong>{item.title}</strong>{item.prepMinutes && <small>{item.cookMinutes ? item.prepMinutes+item.cookMinutes : item.prepMinutes} min</small>}<span className="discovery-stores">{[...new Set(alternatives.map(o=>storeNames[o.store]))].join(' · ')}</span>{discount>0 && <span className="discovery-saving">Save up to {euro(discount)}</span>}</span></button>)}</div>{savedResults.length>4 && <button className="discovery-show-more" type="button" onClick={()=>setShowSaved(!showSaved)}>{showSaved ? 'Show less' : 'Show all recipes'}</button>}</>}</section>
    {recipe && current && createPortal(<div className="discovery-overlay"><section className="discovery-dialog" role="dialog" aria-modal="true" aria-label={recipe.title}>
      <div className="discovery-dialog-header"><span>{recipe.review ? 'Recipe · Beta' : 'Recipe'}</span><button ref={closeRef} type="button" onClick={() => setOpened(null)} aria-label="Close recipe">×</button></div>
      <div className="discovery-dialog-body"><button ref={photoButton} type="button" className="discovery-photo-open" disabled={!recipe.photo} aria-label={`View ${recipe.title} image fullscreen`} onClick={()=>setPhotoOpen(true)}><RecipeArt recipe={recipe} large/></button><h2>{recipe.title}</h2><p className="discovery-meta">{recipe.cookMinutes ? `◷ Prep ${recipe.prepMinutes} min · Cook ${recipe.cookMinutes} min (estimated)` : recipe.prepMinutes ? `◷ ${recipe.prepMinutes} min` : 'Cooking time unavailable'}</p>
      {!recipe.servings && <p className="discovery-hint">Original servings are unknown; ingredient quantities cannot be scaled.</p>}<div className="discovery-portions"><strong>Servings</strong><div><button type="button" aria-label="Decrease servings" disabled={!recipe.servings || servings<=1} onClick={()=>setServings(servings-1)}>−</button><output aria-label="Servings">{recipe.servings ? servings : 'Unknown'}</output><button type="button" aria-label="Increase servings" disabled={!recipe.servings || servings>=24} onClick={()=>setServings(servings+1)}>+</button></div></div>
      <div className="discovery-cost"><div className="discovery-cost-heading"><strong>Offer cost overview</strong><span>{required.length-priced.length > 0 ? `${required.length-priced.length} unknown` : 'Prices complete'}</span></div><div className="discovery-cost-values">{priced.length > 0 && <span><small>{priced.length === required.length ? 'Package cost' : 'Known packages'}</small><b>{euro(total)}</b></span>}{priced.length > 0 && priced.every(item=>item.line.usedCents !== null) && <span><small>Estimated used{priced.length < required.length ? ' · partial' : ''}</small><b>{euro(used)}</b></span>}{saving>0 && <span><small>Verified savings</small><b className="discovery-saving">{euro(saving)}</b></span>}</div><small>{priced.length} of {required.length} required ingredients priced</small><details className="discovery-cost-info"><summary>How costs are calculated</summary><p>Unknown prices are excluded. Cards show savings on one of each matched offer; your savings here use the packs required and reflect the full recipe. Selected shopping costs include only checked ingredients. Estimated used costs are based on the proportion of each package used.</p></details></div>
      <h3>Ingredients</h3><p className="discovery-hint">Select the ingredients you want to buy.</p><div className="discovery-select-actions"><button type="button" onClick={()=>setSelected(Object.fromEntries(lines.map(line=>[line.index,true])))}>Select all</button><button type="button" onClick={()=>setSelected({})}>Deselect all</button><span>{shoppingLines.length} selected</span></div>{shoppingLines.length > 0 && <p className="discovery-hint">Selected shopping: {selectedPriced.length === 0 ? `Cost unknown · ${shoppingLines.length} without prices` : selectedPriced.length === shoppingLines.length ? euro(selectedCost) : `${euro(selectedCost)} known · ${shoppingLines.length-selectedPriced.length} unknown`}</p>}
      <div className="discovery-ingredients">{lines.map(({need,index,line,matched,otherStores,chosen})=><label key={index} className={`discovery-ingredient${chosen?' is-selected':''}${matched?' is-offer':''}`}>
        <input type="checkbox" checked={chosen} onChange={event=>setSelected({...selected,[index]:event.target.checked})} aria-label={`Select ${need.name} to buy`}/>
        <OfferArt offer={matched} name={need.name}/><span className="discovery-ingredient-copy"><span className="discovery-ingredient-heading"><strong>{need.name}</strong>{matched && <span className="discovery-offer-badge">On offer</span>}</span><small>{need.text}</small>
          {matched && line.plan.packs.length > 0 && !line.plan.packs.some(pack => pack.offerId === matched.id) && <span className="discovery-offer-line"><b>{storeNames[matched.store]}</b><b>{euro(matched.price_cents)} / pack</b><small>{matched.title} · until {offerDate(matched.valid_to)}</small></span>}
          {line.plan.packs.length ? line.plan.packs.map(pack=><span className="discovery-offer-line" key={pack.offerId}><b>{storeNames[pack.store]}</b><b>{euro(pack.price)} / pack</b><small>{pack.count} × {pack.quantity} · until {offerDate(pack.to)}</small></span>) : matched ? <span className="discovery-offer-line"><b>{storeNames[matched.store]}</b><b>{euro(matched.price_cents)} / pack</b><small>{matched.title} · until {offerDate(matched.valid_to)}. Required package quantity unknown.</small></span> : <small>No verified price</small>}
          {otherStores.map(offer => <span className="discovery-offer-line" key={offer.id}><b>{storeNames[offer.store]}</b><b>{euro(offer.price_cents)} / pack</b><small>Until {offerDate(offer.valid_to)}</small></span>)}
        </span></label>)}</div>
      <button type="button" className="discovery-primary discovery-add-selected" disabled={busy || shopping.busy || !shoppingLines.length} onClick={()=>review(recipe)}>Add {shoppingLines.length} {shoppingLines.length === 1 ? 'ingredient' : 'ingredients'} to shopping list</button>
      <h3>Cooking steps</h3><p className="discovery-progress" aria-live="polite">{completed} of {steps.length} steps completed</p><progress className="discovery-progress-bar" aria-label="Cooking progress" value={completed} max={steps.length || 1}/><ol className="discovery-steps">{steps.map((step,index)=><li key={index} className={completedSteps[`${recipe.id}:${index}`]?'is-complete':''}><label><input type="checkbox" checked={!!completedSteps[`${recipe.id}:${index}`]} onChange={event=>setCompletedSteps({...completedSteps,[`${recipe.id}:${index}`]:event.target.checked})} aria-label={`Mark step ${index + 1} complete`}/><span className="discovery-step-number">{index + 1}</span><span>{step.replace(/^\d+\.\s*/, '')}</span></label></li>)}</ol><p className="discovery-hint">{recipe.review && 'Beta · Not cooking-tested. '}Keep raw meat and fish separate from other food; wash hands and utensils after handling.</p>
      {savedEntry?.notes && <p className="discovery-hint">{savedEntry.notes}</p>}{savedEntry?.recipe_caption && <details><summary>Original caption</summary><p>{savedEntry.recipe_caption}</p></details>}{originalLink && !catalogRecipeFor(savedEntry!) && <a href={originalLink} target="_blank" rel="noreferrer">Open original recipe ↗</a>}
      {error && <p role="alert">{error}</p>}{notice && <p role="status">{notice}</p>}
      <div className="discovery-actions">{!recipe.id.startsWith('saved:') && <button type="button" disabled={!shopping.household || busy} onClick={()=>void saveAction(recipe,false)}>Save recipe</button>}<label>Dinner date <input type="date" min={localDate(new Date())} value={day} onChange={event=>setDay(event.target.value)} /></label><button type="button" disabled={!shopping.household || busy || !day} onClick={()=>void saveAction(recipe,true)}>{recipe.id.startsWith('saved:') ? 'Plan dinner' : 'Save & plan dinner'}</button></div>
      </div></section>{photoOpen && <div className="discovery-photo-viewer" role="dialog" aria-modal="true" aria-label={`${recipe.title} image`}><div className="discovery-photo-viewer-header"><button type="button" autoFocus onClick={()=>{setPhotoOpen(false);photoButton.current?.focus();}}>Close</button></div><div className="discovery-photo-viewer-body"><img src={recipe.photo} alt={`Image of ${recipe.title}`} /></div></div>}</div>,document.body)}
  </section>;
}
