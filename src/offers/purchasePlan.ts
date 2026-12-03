import { safeOfferPhoto } from './offerThumbnail';
import { foodGroup, isRestrictedOffer } from '../../supabase/functions/_shared/foodOffers';
import { euro, offerProductName, storeNames, type StoreId } from '../../supabase/functions/_shared/offerMatching';
import { ingredientDetails } from '../collections/recipeDetails';
import { servingCount } from '../pricing/recipeCost';
import type { BaseUnit } from '../pricing/productPrices';
import type { Offer } from './useOffers';

export type Amount = { value: number; unit: BaseUnit };
export type Pack = {
  store: StoreId;
  offerId: string;
  title: string;
  brand: string;
  quantity: string;
  count: number;
  price: number;
  regular?: number;
  photoUrl?: string;
  from: string;
  to: string;
  group: string;
};
export type PurchasePlan = { need: Amount | null; packs: Pack[]; group: string };
export type Need = { name: string; amount: Amount | null; text: string };

const units: Record<string, [BaseUnit, number]> = {
  g: ['g', 1], kg: ['g', 1000], mg: ['g', 0.001],
  ml: ['ml', 1], l: ['ml', 1000], el: ['ml', 15], tl: ['ml', 5], tbsp: ['ml', 15], tsp: ['ml', 5], oz: ['g', 28.3495], lb: ['g', 453.592], lbs: ['g', 453.592],
  stück: ['pc', 1], st: ['pc', 1], pieces: ['pc', 1], piece: ['pc', 1], pc: ['pc', 1],
};
const fractions: Record<string, number> = { '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 1/3, '⅔': 2/3 };

export const productKey = (value: string) => value.normalize('NFKC').trim().toLocaleLowerCase('de-DE').replace(/\s+/g, ' ');

export function parseAmount(text: string, allowCount = false): Amount | null {
  const match = /^(?:(\d+)\s*[x×]\s*)?(\d+(?:[.,]\d+)?(?:\/\d+)?|[½¼¾⅓⅔])\s*([\p{L}]+)?\.?$/iu.exec(text.trim().toLocaleLowerCase('de-DE'));
  if (!match) return null;
  const [numerator, denominator = '1'] = match[2].split('/');
  const number = fractions[match[2]] ?? (Number(numerator.replace(',', '.')) / Number(denominator));
  const unit = match[3] ? units[match[3]] : allowCount ? units.pc : undefined;
  const value = number * Number(match[1] ?? 1) * (unit?.[1] ?? 0);
  return unit && Number.isFinite(value) && value > 0 ? { value, unit: unit[0] } : null;
}

export function amountLabel(amount: Amount) {
  if (amount.unit === 'pc') {
    const whole = Math.floor(amount.value); const remainder = amount.value - whole;
    const fractions: [number, string][] = [[1/4, '¼'], [1/3, '⅓'], [1/2, '½'], [2/3, '⅔'], [3/4, '¾']];
    const fraction = fractions.find(([value]) => Math.abs(remainder - value) < 0.02);
    const value = fraction ? `${whole || ''}${fraction[1]}` : Number(amount.value.toFixed(2)).toLocaleString('en-GB');
    return `${value} ${Math.abs(amount.value - 1) < 0.001 ? 'piece' : 'pieces'}`;
  }
  const rounded = amount.value >= 100 ? Math.round(amount.value / 10) * 10 : amount.value >= 20 ? Math.round(amount.value / 5) * 5 : Number(amount.value.toFixed(1));
  return `${Math.abs(rounded - amount.value) > 0.01 ? '≈ ' : ''}${rounded.toLocaleString('en-GB')} ${amount.unit}`;
}

export function recipeNeeds(recipe: { recipe_ingredients: string; recipe_servings: string | null }, portions: number): Need[] {
  const count = servingCount(recipe.recipe_servings);
  return ingredientDetails(recipe.recipe_ingredients).ingredients.filter(item => !item.heading).map(item => {
    const measured = parseAmount(item.quantity, true);
    const amount = count && measured ? { ...measured, value: measured.value * portions / count } : null;
    const spoon = /(?:^|\s)(el|tl|tbsp|tsp)\.?$/i.exec(item.quantity);
    const spoonLabel = amount && spoon ? `${amountLabel({ value: amount.value / (/^(?:el|tbsp)$/i.test(spoon[1]) ? 15 : 5), unit: 'pc' }).replace(/ pieces?$/, '')} ${/^(?:el|tbsp)$/i.test(spoon[1]) ? 'tbsp' : 'tsp'}` : null;
    return { name: item.name, amount, text: [spoonLabel ?? (amount ? amountLabel(amount) : item.quantity), item.alternative].filter(Boolean).join(' · ') };
  });
}

export function combineNeeds(needs: Need[]): Need[] {
  const combined = new Map<string, Need>();
  return needs.map((need, index) => {
    const key = need.amount ? JSON.stringify([productKey(need.name), need.amount.unit]) : `unknown-${index}`;
    const previous = combined.get(key);
    if (!previous || !need.amount || !previous.amount) {
      const copy = { ...need };
      combined.set(key, copy);
      return copy;
    }
    previous.amount = { ...need.amount, value: previous.amount.value + need.amount.value };
    previous.text = amountLabel(previous.amount);
    return null;
  }).filter((need): need is Need => !!need);
}

const conditional = /coupon|rabattcode|app[- ]preis|kaufland card|kundenkarte|mit karte|\bab \d+\s*(?:pack|stück|flasch)|mbw|pfand/i;
export const hasPriceCondition = (offer: Offer) => conditional.test(`${offer.title} ${offer.quantity_text} ${offer.base_price_text}`);

export function offerPack(offer: Offer, count = 1): Pack {
  return {
    store: offer.store, offerId: offer.id, title: offer.title, brand: offer.brand, quantity: offer.quantity_text, count,
    price: offer.price_cents, regular: offer.regular_price_cents ?? undefined, photoUrl: offer.origin === 'import' ? safeOfferPhoto(offer.photo ?? undefined) ?? undefined : undefined, from: offer.valid_from, to: offer.valid_to, group: offer.category,
  };
}

const gcd = (a: number, b: number): number => b ? gcd(b, a % b) : a;
const ingredients = [
  ['hähnchenbrust', 'hähnchenbrustfilet', 'hähnchenbrustfilet teilstücke xxl', 'hähnchen brustfilet teilstücke', 'chicken breast', 'chicken breasts', 'chicken breast fillets'],
  ['naturjoghurt', 'plain yogurt', 'plain yoghurt'],
  ['hähnchenschenkel', 'hähnchenkeulen', 'chicken thighs', 'chicken legs'],
  ['kartoffel', 'kartoffeln', 'speisekartoffeln', 'potato', 'potatoes'],
  ['paprika', 'bell pepper', 'bell peppers'],
  ['rote paprika', 'red bell pepper'],
  ['tomate', 'tomaten', 'tomato', 'tomatoes'],
  ['cherrytomaten', 'kirschtomaten', 'cocktailrispentomaten', 'cherry tomatoes'],
  ['erdbeeren', 'erdbeere', 'strawberries', 'strawberry'],
  ['apfel', 'äpfel', 'apple', 'apples'],
  ['reis', 'rice'], ['nudeln', 'pasta'],
  ['mozzarella', 'mozzarella kugel', 'mozzarella fior di latte'],
  ['gnocchi', 'frische gnocchi'],
  ['quark', 'speisequark'],
  ['zwiebel', 'zwiebeln', 'onion', 'onions'],
  ['champignons', 'champignon', 'pilze', 'pilz', 'mushroom', 'mushrooms'],
  ['knoblauch', 'garlic'],
  ['möhre', 'möhren', 'karotten', 'carrot', 'carrots'],
  ['grüne bohnen', 'green beans'],
  ['garnelen', 'shrimp', 'prawns'],
  ['sahne', 'schlagsahne', 'heavy cream', 'whipping cream'],
  ['butter', 'süßrahmbutter'],
  ['milch', 'milk'], ['vollmilch', 'whole milk'],
  ['jasminreis', 'jasmine rice'],
  ['rinderhack', 'rinderhackfleisch', 'ground beef', 'beef mince'],
  ['magerquark', 'speisequark magerstufe'],
];
const ingredientKeys = new Map(ingredients.flatMap(group => group.map(value => [value, group[0]] as const)));
function ingredientKey(value: string) {
  const normalized = offerProductName(value.trim().replace(/,\s*(?:(?:fein |grob )?gehackt|gewürfelt|geschält|chopped|diced|peeled|sliced|minced)\b.*$/i, ''));
  return ingredientKeys.get(normalized) ?? normalized;
}

const riskyIngredient = /alkohol|alcohol|spirituos|likör|liqueur|champagne|sherry|whisk(?:e)?y|vodka|wodka|(?:^|[\s-])rum(?:$|[\s-])/i;

function needKey(name: string) {
  return isRestrictedOffer(name) || riskyIngredient.test(name) ? null : ingredientKey(name);
}

function ingredientOfferKey(offer: Offer) {
  if (isRestrictedOffer(offer.title, offer.brand) || riskyIngredient.test(`${offer.title} ${offer.brand}`)) return null;
  const name = offerProductName(offer.title.replace(/^(?:dtsch|marokk|span|ital|niederl)\.\s+/i, '').replace(/\b\d+(?:[.,]\d+)?\s*%\s*fett\s*$/i, ''));
  const brand = offerProductName(offer.brand);
  const withoutBrand = brand && name.startsWith(brand + ' ') ? name.slice(brand.length + 1) : name;
  return ingredientKey(withoutBrand);
}

export function offerMatchesIngredient(need: Need, offer: Offer) {
  const key = needKey(need.name);
  return key !== null && key === ingredientOfferKey(offer);
}

/** Index once for recipe discovery and preserve catalog order across aliases. */
export function indexIngredientOffers(offers: Offer[]) {
  const byIngredient = new Map<string, { offer: Offer; position: number }[]>();
  offers.forEach((offer, position) => {
    const key = ingredientOfferKey(offer);
    if (key === null) return;
    const matches = byIngredient.get(key);
    if (matches) matches.push({ offer, position });
    else byIngredient.set(key, [{ offer, position }]);
  });
  return (name: string, aliases: string[] = []) => {
    const keys = new Set([name, ...aliases].map(needKey));
    const matches = [...keys].flatMap(key => key === null ? [] : byIngredient.get(key) ?? []);
    if (keys.size > 1) matches.sort((a, b) => a.position - b.position);
    return matches.map(match => match.offer);
  };
}

function packageAmount(text: string) {
  const quantity = text.trim().replace(/[‐‑‒–—−]/g, '-').replace(/^je\s+/i, '').replace(/[- ](?:pack(?:ung|g\.?)|großpack(?:ung|g\.?)|sack|beutel|flasche|dose|glas|stückpackung|pet[-–]fl\.?|schale)$/i, '').replace(/(?<=\d)[-–](?=[a-z])/i, ' ');
  return parseAmount(quantity);
}

export function cheapestPacks(need: Need, offers: Offer[], aliases: string[] = []): Pack[] {
  if (!need.amount) return [];
  const { value, unit } = need.amount;
  const keys = new Set([need.name, ...aliases].map(needKey));
  keys.delete(null);
  if (!keys.size) return [];
  const choices = offers.flatMap(offer => {
    const amount = packageAmount(offer.quantity_text);
    return amount?.unit === unit && keys.has(ingredientOfferKey(offer)) &&
      !hasPriceCondition(offer) && offer.price_cents > 0
      ? [{ offer, size: Math.round(amount.value * 1000) }] : [];
  }).filter(choice => choice.size > 0);
  if (!choices.length) return [];
  const step = choices.reduce((size, choice) => gcd(size, choice.size), 0);
  const target = Math.ceil(value * 1000 / step - 1e-9);
  if (target > 100_000) return []; // Unusually fine or large measurements need manual review.
  const costs = new Float64Array(target + 1).fill(Infinity);
  const previous = new Int32Array(target + 1);
  const picked = new Int32Array(target + 1);
  costs[0] = 0;
  for (let covered = 0; covered < target; covered++) {
    if (!Number.isFinite(costs[covered])) continue;
    choices.forEach(({ offer, size }, index) => {
      const next = Math.min(target, covered + size / step);
      const cost = costs[covered] + offer.price_cents;
      if (cost >= costs[next]) return;
      costs[next] = cost;
      previous[next] = covered;
      picked[next] = index;
    });
  }
  const counts = new Map<number, number>();
  for (let cursor = target; cursor > 0; cursor = previous[cursor]) {
    const index = picked[cursor];
    counts.set(index, (counts.get(index) ?? 0) + 1);
  }
  return [...counts].map(([index, count]) => offerPack(choices[index].offer, count));
}

export const packTotal = (packs: Pack[]) => packs.reduce((sum, pack) => sum + pack.count * pack.price, 0);

export function purchaseLine(need: Need, offers: Offer[], today: string, aliases: string[] = []) {
  const packs = cheapestPacks(need, offers.filter(offer => offer.valid_to >= today), aliases);
  const packSizes = packs.map(pack => ({ pack, amount: packageAmount(pack.quantity) }));
  const totalQuantity = packSizes.reduce((sum, entry) => sum + (entry.amount && need.amount && entry.amount.unit === need.amount.unit ? entry.amount.value * entry.pack.count : 0), 0);
  const usedCents = need.amount && totalQuantity > 0 && packSizes.every(entry => entry.amount?.unit === need.amount?.unit)
    ? Math.round(packTotal(packs) * need.amount.value / totalQuantity) : null;
  const comparable = packs.filter(pack => Number.isInteger(pack.regular) && pack.regular! > pack.price);
  return {
    need,
    usedCents,
    saving: comparable.reduce((sum, pack) => sum + pack.count * (pack.regular! - pack.price), 0),
    comparable: comparable.length,
    plan: { need: need.amount, packs, group: packs[0]?.group ?? foodGroup(need.name) ?? 'Weitere Einkäufe' } satisfies PurchasePlan,
    cents: packs.length ? packTotal(packs) : null,
  };
}

export const packLabel = (pack: Pack, today: string) =>
  pack.to < today ? `${pack.count} × ${[pack.quantity, storeNames[pack.store]].filter(Boolean).join(' · ')} · Offer expired`
    : `${pack.count} × ${[pack.quantity, storeNames[pack.store], euro(pack.price)].filter(Boolean).join(' · ')} · ${pack.from > today ? `Available from ${pack.from}` : `Until ${pack.to}`}`;

/** Pantry staples do not make a recipe relevant on their own. */
export function isMainIngredient(name: string) {
  return !/^(?:[\p{L}-]*butter|[\p{L}-]*öl|[\p{L} -]* oil|oil|(?:rote |red )?zwiebel(?:n)?|(?:red |white |yellow )?onions?|shallot|shallots|knoblauch|garlic|salt|salz|pepper|pfeffer|spice|spices|gewürz(?:e)?|zucker|sugar|water|wasser|flour|mehl)$/iu.test(name.trim());
}
type MatchLine = { need: Need; plan: PurchasePlan; saving: number; matchingOffer?: Offer };
export function recipeMatchTier(lines: MatchLine[]): 'Best deals' | 'Good deals' | 'More ideas' | null {
  const matched = lines.filter(line => !!line.matchingOffer || line.plan.packs.length > 0);
  const main = matched.filter(line => isMainIngredient(line.need.name));
  if (!main.length) return null;
  if (matched.length >= 2 && main.some(line => line.plan.packs.length > 0)) return 'Best deals';
  if (main.some(line => line.plan.packs.length > 0)) return 'Good deals';
  return 'More ideas';
}
export function recipeMatchScore(lines: MatchLine[]) {
  const tier = recipeMatchTier(lines);
  if (!tier) return null;
  const matched = lines.filter(line => !!line.matchingOffer || line.plan.packs.length > 0);
  const mains = matched.filter(line => isMainIngredient(line.need.name)).length;
  const rank = tier === 'Best deals' ? 3000 : tier === 'Good deals' ? 2000 : 1000;
  return rank + mains * 100 + (matched.length / Math.max(1, lines.length)) * 50 + matched.length * 10 + Math.min(20, matched.reduce((sum, line) => sum + line.saving, 0) / 100);
}
