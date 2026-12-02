// Decides whether an Offer looks like a saved Favorite. Shared by the app and the
// push-delivery Edge Function, so the Offers page and the weekly push agree.
// Pure TypeScript without imports: Vite and Deno both load this file directly.

export type StoreId = 'kaufland' | 'aldi_sued' | 'lidl' | 'rewe' | 'netto' | 'edeka';
export const storeNames: Record<StoreId, string> = { kaufland: 'Kaufland', aldi_sued: 'ALDI SÜD', lidl: 'Lidl', rewe: 'REWE', netto: 'Netto', edeka: 'EDEKA' };

export type MatchableOffer = { id: string; store: StoreId; title: string; brand: string; price_cents: number };
export type MatchableFavorite = { id: string; name: string; brand: string; flavor?: string };
export type MatchRejection = { favorite_id: string; offer_key: string; confirmed?: boolean };
export type Confidence = 'sure' | 'maybe' | 'alternative';
export type FavoriteMatch<O extends MatchableOffer, F extends MatchableFavorite> = { favorite: F; offer: O; confidence: Confidence };

/** Stable key of an Offer's Product, used to remember "Doesn't match" across weeks. */
export function offerKey(offer: Pick<MatchableOffer, 'store' | 'brand' | 'title'>) {
  return `${offer.store}|${offer.brand} ${offer.title}`.toLocaleLowerCase('de-DE').replace(/\s+/g, ' ').trim().slice(0, 400);
}

// Strip explicit pack sizes before comparing product names.
export function offerProductName(value: string) {
  return value.normalize('NFKC').toLocaleLowerCase('de-DE')
    .replace(/\b\d+(?:[.,]\d+)?\s*[-–]?\s*(?:kg|g|ml|l)(?=$|[^\p{L}])/gu, ' ')
    .replace(/\b(?:je|packg|packung)\b/g, ' ').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

export function matchFavorites<O extends MatchableOffer, F extends MatchableFavorite>(offers: O[], favorites: F[], rejections: MatchRejection[] = []): FavoriteMatch<O, F>[] {
  const decisions = new Map(rejections.map(item => [`${item.favorite_id}\u0000${item.offer_key}`, item.confirmed ?? false]));
  const matches: FavoriteMatch<O, F>[] = [];
  if (!favorites.length) return matches;
  const products = offers.map(offer => {
    const brand = offerProductName(offer.brand);
    const full = offerProductName(offer.title);
    const name = brand && full.startsWith(brand + ' ') ? full.slice(brand.length + 1) : full;
    return { offer, brand, name, key: decisions.size ? offerKey(offer) : '' };
  });
  for (const favorite of favorites) {
    const base = offerProductName(favorite.name);
    const brand = offerProductName(favorite.brand);
    const flavor = offerProductName(favorite.flavor ?? '');
    // Category labels are not product identities and produce misleading matches.
    if (!base || /^(?:food|lebensmittel|obst|gemüse|fruit|vegetables|fleisch|meat|käse|cheese|drinks|getränke|dairy|molkerei|snacks)$/.test(base)) continue;
    const expected = flavor && !base.endsWith(' ' + flavor) ? `${base} ${flavor}` : base;
    for (const { offer, brand: offeredBrand, name, key } of products) {
      const decision = decisions.size ? decisions.get(`${favorite.id}\u0000${key}`) : undefined;
      if (decision === false) continue;
      const exact = name === expected;
      const sameBase = name === base || (!!flavor && name.startsWith(base + ' ') && !/\b(?:oder|verschiedene)\b/.test(name));
      if (!decision && !exact && !sameBase) continue;
      const knownBrands = !!brand && !!offeredBrand;
      const confidence = decision || (exact && knownBrands && brand === offeredBrand) ? 'sure'
        : (knownBrands && brand !== offeredBrand) || (sameBase && name !== base && !exact) ? 'alternative' : 'maybe';
      matches.push({ favorite, offer, confidence });
    }
  }
  const order = { sure: 0, maybe: 1, alternative: 2 };
  return matches.sort((a, b) => order[a.confidence] - order[b.confidence] || a.offer.price_cents - b.offer.price_cents);
}

export const euro = (cents: number) => `${(cents / 100).toFixed(2).replace('.', ',')} €`;

/** Text of the weekly push, or null when nothing is worth a notification. */
export function weeklyOfferMessage<O extends MatchableOffer, F extends MatchableFavorite>(matches: FavoriteMatch<O, F>[]) {
  const sure = matches.filter(match => match.confidence === 'sure');
  // Matches are sorted cheapest first, so the first one per Favorite is its best Offer.
  const bestPerFavorite = sure.filter((match, index) => sure.findIndex(other => other.favorite.id === match.favorite.id) === index);
  if (!bestPerFavorite.length) {
    const maybe = new Set(matches.filter(match => match.confidence === 'maybe').map(match => match.favorite.id)).size;
    return maybe ? `This week ${maybe} of your favorites might be on offer.` : null;
  }
  const named = bestPerFavorite.slice(0, 2).map(match => `${match.favorite.name} at ${storeNames[match.offer.store]} ${euro(match.offer.price_cents)}`);
  const more = bestPerFavorite.length - named.length;
  return `On offer this week: ${named.join(', ')}${more ? ` + ${more} more` : ''}.`;
}
