import { foodGroup } from '../../supabase/functions/_shared/foodOffers';
import { euro, offerProductName, storeNames, type StoreId } from '../../supabase/functions/_shared/offerMatching';
import { ingredientDetails } from '../collections/recipeDetails';
import { findProduct, servingCount } from '../pricing/recipeCost';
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
  ml: ['ml', 1], l: ['ml', 1000], oz: ['g', 28.3495], lb: ['g', 453.592], lbs: ['g', 453.592],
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

export const amountLabel = (amount: Amount) => `${Number(amount.value.toFixed(3)).toLocaleString('de-DE')} ${amount.unit === 'pc' ? 'Stk.' : amount.unit}`;

export function recipeNeeds(recipe: { recipe_ingredients: string; recipe_servings: string | null }, portions: number): Need[] {
  const count = servingCount(recipe.recipe_servings);
  return ingredientDetails(recipe.recipe_ingredients).ingredients.filter(item => !item.heading).map(item => {
    const measured = parseAmount(item.quantity, true);
    const amount = count && measured ? { ...measured, value: measured.value * portions / count } : null;
    return { name: item.name, amount, text: [amount ? amountLabel(amount) : item.quantity, item.alternative].filter(Boolean).join(' · ') };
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
    price: offer.price_cents, regular: offer.regular_price_cents ?? undefined, photoUrl: offer.origin === 'import' ? offer.photo ?? undefined : undefined, from: offer.valid_from, to: offer.valid_to, group: offer.category,
  };
}

const gcd = (a: number, b: number): number => b ? gcd(b, a % b) : a;
const ingredients = [
  ['hähnchenbrust', 'hähnchenbrustfilet', 'hähnchenbrustfilet teilstücke xxl', 'chicken breast', 'chicken breasts', 'chicken breast fillets'],
  ['hähnchenschenkel', 'hähnchenkeulen', 'chicken thighs', 'chicken legs'],
  ['kartoffel', 'kartoffeln', 'speisekartoffeln', 'potato', 'potatoes'],
  ['paprika', 'bell pepper', 'bell peppers'],
  ['rote paprika', 'red bell pepper'],
  ['tomate', 'tomaten', 'tomato', 'tomatoes'],
  ['cherrytomaten', 'kirschtomaten', 'cocktailrispentomaten', 'cherry tomatoes'],
  ['mozzarella', 'mozzarella kugel', 'mozzarella fior di latte'],
  ['gnocchi', 'frische gnocchi'],
  ['quark', 'speisequark'],
  ['zwiebel', 'zwiebeln', 'onion', 'onions'],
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

export function offerMatchesIngredient(need: Need, offer: Offer) {
  const name = offerProductName(offer.title.replace(/^(?:dtsch|marokk|span|ital|niederl)\.\s+/i, ''));
  const brand = offerProductName(offer.brand);
  const withoutBrand = brand && name.startsWith(brand + ' ') ? name.slice(brand.length + 1) : name;
  return ingredientKey(need.name) === ingredientKey(withoutBrand);
}

export function cheapestPacks(need: Need, offers: Offer[]): Pack[] {
  if (!need.amount) return [];
  const { value, unit } = need.amount;
  const choices = offers.flatMap(offer => {
    const quantity = offer.quantity_text.trim().replace(/[‐‑‒–—−]/g, '-').replace(/^je\s+/i, '').replace(/[- ](?:pack(?:ung|g\.?)|großpack(?:ung|g\.?)|sack|beutel|flasche|dose|glas|stückpackung|pet[-–]fl\.?|schale)$/i, '').replace(/(?<=\d)[-–](?=[a-z])/i, ' ');
    const amount = parseAmount(quantity);
    return amount?.unit === unit && offerMatchesIngredient(need, offer) &&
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

export function purchaseLine(need: Need, offers: Offer[], today: string) {
  const packs = cheapestPacks(need, offers.filter(offer => offer.valid_to >= today));
  const product = findProduct(ingredientKey(need.name));
  const estimate = need.amount && product?.unit === need.amount.unit && product.price > 0
    ? Math.ceil(need.amount.value / product.pack) * Math.round(product.price * 100) : null;
  const comparable = packs.filter(pack => Number.isInteger(pack.regular) && pack.regular! > pack.price);
  return {
    need,
    saving: comparable.reduce((sum, pack) => sum + pack.count * (pack.regular! - pack.price), 0),
    comparable: comparable.length,
    plan: { need: need.amount, packs, group: packs[0]?.group ?? foodGroup(need.name) ?? 'Weitere Einkäufe' } satisfies PurchasePlan,
    cents: packs.length ? packTotal(packs) : estimate,
  };
}

export const packLabel = (pack: Pack, today: string) =>
  pack.to < today ? `${pack.count} × ${[pack.quantity, storeNames[pack.store]].filter(Boolean).join(' · ')} · Offer expired`
    : `${pack.count} × ${[pack.quantity, storeNames[pack.store], euro(pack.price)].filter(Boolean).join(' · ')} · ${pack.from > today ? `Available from ${pack.from}` : `Until ${pack.to}`}`;
