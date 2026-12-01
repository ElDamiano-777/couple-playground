import { catalogRecipeFor, recipeImage } from './catalogIdentity';
import { ProductIllustration } from '../shared/ProductIllustration';
import PurchasePreview from '../offers/PurchasePreview';
import { hasPriceCondition, offerMatchesIngredient, purchaseLine } from '../offers/purchasePlan';
import { offerWeek, type Offer } from '../offers/useOffers';
import { storeNames } from '../../supabase/functions/_shared/offerMatching';
import type { PurchaseChange } from '../shared/useSharedShopping';
import '../offers/offers.css';
import { useState } from 'react';
import type { FolderEntry } from './useFolderEntries';
import type { SharedShoppingState } from '../shared/useSharedShopping';
import { Symbol } from '../ui/Symbol';
import { recipeSourceUrl } from './recipeImport';
import { captionSections } from './captionRecipe';
import { ingredientDetails, instructionSteps } from './recipeDetails';
import { euro, servingCount } from '../pricing/recipeCost';
import { recipeNeeds } from '../offers/purchasePlan';

export default function RecipeDetail({ recipe, shopping, offers, onBack, onEdit, onDelete, busy, online, backLabel = '← Our Recipes' }: {
  recipe: FolderEntry; shopping: SharedShoppingState; offers: Offer[]; onBack: () => void; onEdit?: () => void; onDelete?: () => void; busy: boolean; online: boolean; backLabel?: string;
}) {
  const parsed = ingredientDetails(recipe.recipe_ingredients || '');
  const ingredients = parsed.ingredients.filter(item => !item.heading);
  const steps = instructionSteps(recipe.recipe_instructions || '');
  const caption = recipe.recipe_caption ? captionSections(recipe.recipe_caption) : null;
  const comparable = (value: string) => value.replace(/\s+/g, ' ').trim();
  const represented = !!(caption?.ingredients && caption.instructions && comparable(caption.ingredients) === comparable(recipe.recipe_ingredients || '') && comparable(caption.instructions) === comparable(recipe.recipe_instructions || ''));
  const notes = [recipe.notes?.trim(), ...parsed.notes, represented ? caption?.remainder : ''].filter(Boolean);
  const source = !catalogRecipeFor(recipe) && recipe.recipe_source_url && recipeSourceUrl(recipe.recipe_source_url);
  const social = source && /(^|\.)(instagram\.com|instagr\.am|tiktok\.com)$/i.test(new URL(source).hostname);
  const photo = recipeImage(recipe);
  const linkOnly = !!source && !ingredients.length && !steps.length;
  const [checked, setChecked] = useState<number[]>([]);
  const originalServings = servingCount(recipe.recipe_servings);
  const [portions, setPortions] = useState(originalServings ?? 2);
  const scaled = recipeNeeds({ recipe_ingredients: recipe.recipe_ingredients || '', recipe_servings: recipe.recipe_servings || null }, portions);
  const [preview, setPreview] = useState<PurchaseChange[] | null>(null);
  const [completed, setCompleted] = useState<number[]>([]);
  const [message, setMessage] = useState('');
  const today = offerWeek().today;
  const active = offers.filter(offer => offer.valid_from <= today && offer.valid_to >= today && offer.price_cents > 0 && !hasPriceCondition(offer));
  const catalog = catalogRecipeFor(recipe);
  const lines = scaled.map(need => {
    const aliases = catalog?.ingredients.find(item => item.name.toLowerCase() === need.name.toLowerCase())?.aliases || [];
    const matching = active.find(offer => offerMatchesIngredient(need, offer) || aliases.some(name => offerMatchesIngredient({...need, name}, offer)));
    return { need, matching, line: purchaseLine(need, active, today, aliases) };
  });
  function openShopping() {
    if (!online) { setMessage('Connect to add ingredients to your shared shopping list.'); return; }
    setPreview(lines.filter((_,index)=>checked.includes(index)).map(({need,line})=>({name:need.name, notes:need.text, plan:line.plan, selectedByUser:true})));
    void shopping.refresh();
  }
  function toggle(value: number, values: number[], update: (values: number[]) => void) { update(values.includes(value) ? values.filter(item => item !== value) : [...values, value]); }
  return <>
    <button className="text-action recipe-back" onClick={onBack}>{backLabel}</button>
    <article className="recipe-detail">
      <div className="recipe-image">{photo ? <img src={photo} referrerPolicy="no-referrer" alt="" /> : <span aria-hidden="true"><Symbol name="recipe" /></span>}</div>
      <div className="recipe-detail-copy">
        <h1>{recipe.title}</h1>
        <div className="recipe-meta">{recipe.recipe_category && <span>{recipe.recipe_category}</span>}{recipe.preparation_minutes && <span>{recipe.preparation_minutes} min</span>}{recipe.recipe_servings && <span>Yield: {recipe.recipe_servings}</span>}</div>
        {linkOnly && <div className="recipe-link-only"><Symbol name="recipe" /><h2>Saved recipe link</h2><p>Open the original to see this recipe.</p>{source && <a className="primary" href={source} target={social ? undefined : "_blank"} rel="noopener noreferrer">Open Original ↗</a>}</div>}
        {ingredients.length > 0 && <section className="recipe-details-section" aria-labelledby="recipe-ingredients-heading">
          <div className="recipe-section-header"><div><h2 id="recipe-ingredients-heading">Ingredients</h2><p>Select the ingredients you want to buy.</p></div></div><div className="recipe-select-actions"><button type="button" onClick={()=>setChecked(ingredients.map((_,index)=>index))}>Select all</button><button type="button" onClick={()=>setChecked([])}>Deselect all</button><span>{checked.length} selected</span></div>{originalServings ? <div className="discovery-portions"><strong>Servings</strong><div><button type="button" aria-label="Decrease servings" disabled={portions<=1} onClick={()=>setPortions(portions-1)}>−</button><span aria-label="Servings">{portions}</span><button type="button" aria-label="Increase servings" disabled={portions>=24} onClick={()=>setPortions(portions+1)}>+</button></div></div> : <p>Original servings are unknown; quantities cannot be scaled.</p>}
          <div className="recipe-ingredient-list">{(() => { let index = -1; return parsed.ingredients.map((item, position) => {
            if (item.heading) return <h3 className="recipe-ingredient-heading" key={position}>{item.name}</h3>;
            index += 1; const current = index;
            const match = lines[current]; return <label className="recipe-ingredient" key={position}><input type="checkbox" aria-label={`Select ${item.name} to buy`} checked={checked.includes(current)} onChange={() => toggle(current, checked, setChecked)} /><span className="recipe-ingredient-art"><ProductIllustration name={item.name} ingredient />{match?.matching?.photo && <img src={match.matching.photo} alt="" loading="lazy" onError={event => { event.currentTarget.style.display = 'none'; }} />}</span>{(scaled[current]?.text || item.quantity) && <strong className="recipe-quantity">{scaled[current]?.text || item.quantity} </strong>}<span className="recipe-ingredient-name">{item.name}</span>{match?.matching && <small className="recipe-offer">{storeNames[match.matching.store]} · {euro(match.matching.price_cents)} / pack · Until {match.matching.valid_to}{match.matching.regular_price_cents && match.matching.regular_price_cents > match.matching.price_cents ? ` · Save ${euro(match.matching.regular_price_cents - match.matching.price_cents)} / pack` : ''}</small>}</label>;
          }); })()}</div>
          <button className="recipe-shopping-button" type="button" disabled={shopping.busy || !checked.length} onClick={openShopping}>Add {checked.length} {checked.length === 1 ? 'ingredient' : 'ingredients'} to shopping list</button>
          {message && <p className="feedback" role="status">{message}</p>}
        </section>}
        {steps.length > 0 && <section className="recipe-details-section"><h2>Cooking steps</h2><p aria-live="polite">{completed.length} of {steps.length} steps completed</p><progress aria-label="Cooking progress" value={completed.length} max={steps.length}/><ol className="recipe-steps">{steps.map((step, index) => <li key={index}><label><input type="checkbox" aria-label={`Mark step ${index + 1} complete`} checked={completed.includes(index)} onChange={() => toggle(index, completed, setCompleted)} /><span>{index + 1}</span><p>{step}</p></label></li>)}</ol></section>}
        {recipe.recipe_caption && !represented && <details className="recipe-caption"><summary>Original caption or description</summary><p>{recipe.recipe_caption}</p></details>}
        {notes.length > 0 && <section className="recipe-details-section recipe-notes"><h2>Notes</h2>{notes.map((note, index) => <p className="collection-notes" key={index}>{note}</p>)}</section>}
        {recipe.recipe_source_url && !source && !catalogRecipeFor(recipe) && <p className="small-print">Original post link unavailable. Edit this recipe to add it.</p>}
        {source && !linkOnly && <a className="recipe-original" href={source} target={social ? undefined : "_blank"} rel="noopener noreferrer">Open Original Recipe ↗</a>}
        {(onEdit || onDelete) && <div className="collection-actions">{onEdit && <button className="text-action" disabled={busy} aria-label={`Edit ${recipe.title}`} onClick={onEdit}>Edit</button>}{onDelete && <button className="text-action" disabled={busy || !online} aria-label={`Delete ${recipe.title}`} onClick={onDelete}>Delete</button>}</div>}
      </div>
    </article>
    {preview && <PurchasePreview entries={preview} shopping={shopping} close={() => setPreview(null)} onSaved={() => { setMessage('Added to your shopping list.'); window.setTimeout(() => setMessage(''), 3500); }} />}
  </>;
}
