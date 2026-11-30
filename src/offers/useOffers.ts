import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { foodGroup } from '../../supabase/functions/_shared/foodOffers';
import { supabase } from '../shared/client';
import { matchFavorites, offerKey, type FavoriteMatch, type MatchRejection, type StoreId } from '../../supabase/functions/_shared/offerMatching';

export type Offer = {
  id: string;
  store: StoreId;
  source_id?: string;
  origin: 'import' | 'screenshot';
  household_id: string | null;
  title: string;
  brand: string;
  quantity_text: string;
  price_cents: number;
  regular_price_cents: number | null;
  base_price_text: string;
  category: string;
  photo?: string | null;
  valid_from: string;
  valid_to: string;
};
export type OfferFavorite = { id: string; name: string; brand: string; quantity: string; size?: string; flavor?: string; category: string };
export type ImportRun = { store: StoreId; status: 'running' | 'ok' | 'failed'; started_at: string; finished_at: string | null };
export type OfferMatch = FavoriteMatch<Offer, OfferFavorite>;
export type ScreenshotOffer = { title: string; price_cents: number; brand?: string; quantity_text?: string; photo?: string | null };

export const automaticStores: StoreId[] = ['kaufland', 'aldi_sued'];
export const screenshotStores: StoreId[] = ['lidl', 'rewe', 'netto', 'edeka'];
// Each Store's current Düren Brochure for people to open; kaufDA expressly allows links.
export const brochureLinks: Record<StoreId, string> = {
  kaufland: 'https://filiale.kaufland.de/angebote/uebersicht.html',
  aldi_sued: 'https://www.aldi-sued.de/angebote',
  lidl: 'https://www.kaufda.de/Dueren/Lidl/p-r74',
  rewe: 'https://www.kaufda.de/Dueren/REWE/p-r101',
  netto: 'https://www.kaufda.de/Dueren/Netto-Marken-Discount/p-r9',
  edeka: 'https://www.kaufda.de/Dueren/EDEKA/p-r107',
};

const columns = 'id,store,source_id,origin,household_id,title,brand,quantity_text,price_cents,regular_price_cents,base_price_text,category,valid_from,valid_to';

export function isoDate(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}
/** Monday and Sunday of the current Offer week, as local ISO dates. */
export function offerWeek(now = new Date()) {
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (now.getDay() + 6) % 7);
  const sunday = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 6);
  return { today: isoDate(now), monday: isoDate(monday), sunday: isoDate(sunday) };
}

export function currentOffers(rows: Offer[], today: string, sunday = offerWeek().sunday, includeExpired = false) {
  const distinct = new Map<string, Offer>();
  for (const row of rows) {
    const category = foodGroup(row.title, row.brand, row.category);
    if (!category || (!includeExpired && row.valid_to < today) || row.valid_from > sunday) continue;
    const key = JSON.stringify([row.origin === 'import' ? row.source_id || offerKey(row) : offerKey(row), offerKey(row), row.quantity_text, row.price_cents, row.regular_price_cents, row.base_price_text, row.valid_from, row.valid_to]);
    if (!distinct.has(key) || row.origin === 'screenshot') distinct.set(key, { ...row, category });
  }
  return [...distinct.values()];
}

async function loadAllOffers(sunday: string, since: string) {
  const rows: Offer[] = [];
  for (let from = 0; from < 10000; from += 1000) {
    const query = (fields: string) => supabase.from('offers').select(fields).gte('valid_to', since).lte('valid_from', sunday).order('id').range(from, from + 999);
    let page = await query(columns + ',photo');
    if (page.error?.code === '42703') page = await query(columns);
    if (page.error) throw page.error;
    rows.push(...page.data as unknown as Offer[]);
    if (page.data.length < 1000) break;
  }
  return rows;
}

export function useOffers(userId: string | undefined, household: string | null, active: boolean) {
  const [rows, setRows] = useState<Offer[]>([]);
  const [expired, setExpired] = useState<Offer[]>([]);
  const [runs, setRuns] = useState<ImportRun[]>([]);
  const [favorites, setFavorites] = useState<OfferFavorite[]>([]);
  const [rejections, setRejections] = useState<MatchRejection[]>([]);
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const scope = `${userId ?? ''}:${household ?? ''}`;
  const current = useRef(scope);
  const loadedScope = useRef<string | null>(null);
  current.current = scope;

  const load = useCallback(async () => {
    const requested = scope;
    const { today, sunday } = offerWeek();
    const previous = new Date(`${today}T12:00:00`);
    previous.setDate(previous.getDate() - 30);
    setLoading(true);
    try {
      const [offers, latestRuns, favoriteRows, rejectionRows] = await Promise.all([
        loadAllOffers(sunday, isoDate(previous)),
        supabase.from('offer_import_runs').select('store,status,started_at,finished_at').order('started_at', { ascending: false }).limit(20),
        household ? supabase.from('shopping_favorites').select('id,name,brand,quantity,size,flavor,category').eq('household_id', household) : Promise.resolve({ data: [], error: null }),
        household ? supabase.from('offer_match_rejections').select('*').eq('household_id', household) : Promise.resolve({ data: [], error: null }),
      ]);
      if (current.current !== requested) return;
      if (latestRuns.error || favoriteRows.error || rejectionRows.error) throw latestRuns.error ?? favoriteRows.error ?? rejectionRows.error;
      loadedScope.current = requested;
      setRows(currentOffers(offers, today));
      setExpired(currentOffers(offers, today, sunday, true).filter(offer => offer.valid_to < today));
      setRuns(latestRuns.data as ImportRun[]);
      setFavorites(favoriteRows.data as OfferFavorite[]);
      setRejections(rejectionRows.data as MatchRejection[]);
      setError('');
      setLoaded(true);
    } catch {
      if (current.current === requested) setError('Could not load offers. Check your connection.');
    } finally {
      if (current.current === requested) setLoading(false);
    }
  }, [scope, household]);

  useEffect(() => {
    setRows([]); setExpired([]); setFavorites([]); setRejections([]); setLoaded(false);
  }, [scope]);
  useEffect(() => {
    if (!active) return;
    void load();
    const refresh = () => { if (!document.hidden) void load(); };
    let date = offerWeek().today;
    const timer = window.setInterval(() => {
      const today = offerWeek().today;
      if (today === date || document.hidden) return;
      date = today;
      refresh();
    }, 60_000);
    window.addEventListener('focus', refresh);
    return () => { window.removeEventListener('focus', refresh); window.clearInterval(timer); };
  }, [active, load]);

  const inScope = loadedScope.current === scope;
  const matches = useMemo(() => inScope ? matchFavorites(rows, favorites.filter(favorite => favorite.category !== 'Pets'), rejections) : [], [inScope, rows, favorites, rejections]);
  // Latest finished or running import per automatic Store.
  const latestRun = useMemo(() => Object.fromEntries(automaticStores.map(store => [store, runs.find(run => run.store === store) ?? null])) as Record<StoreId, ImportRun | null>, [runs]);

  async function mutate(action: () => Promise<boolean>) {
    if (busy) return false;
    if (!household || !navigator.onLine) { setError('Connect to the internet to change offers.'); return false; }
    setBusy(true); setError('');
    try { return await action(); } finally { setBusy(false); }
  }

  const saveFavorite = (offer: Offer) => mutate(async () => {
    const result = await supabase.from('shopping_favorites').insert({ household_id: household, category: 'Home', name: offer.title.slice(0, 200), brand: offer.brand.slice(0, 150), quantity: offer.quantity_text.slice(0, 150) }).select('id,name,brand,quantity,size,flavor,category').single();
    if (result.error || !result.data) { setError(result.error?.code === '23505' ? 'This product is already in your favorites.' : 'Could not save the favorite. Please try again.'); return false; }
    if (current.current !== scope) return false;
    setFavorites(previous => [...previous, result.data as OfferFavorite]);
    return true;
  });

  const decideMatch = (match: OfferMatch, confirmed: boolean) => mutate(async () => {
    const rejection = { favorite_id: match.favorite.id, offer_key: offerKey(match.offer), confirmed };
    const result = await supabase.from('offer_match_rejections').insert({ household_id: household, ...rejection });
    if (result.error?.code === '23505') { await load(); return true; }
    if (result.error) { setError('Could not save this decision. Please try again.'); return false; }
    if (current.current !== scope) return false;
    setRejections(previous => [...previous, rejection]);
    return true;
  });

  const saveScreenshotOffers = (store: StoreId, items: ScreenshotOffer[], validFrom: string, validTo: string) => mutate(async () => {
    if (items.some(item => !foodGroup(item.title, item.brand))) { setError('Only recognizable food and drinks can be saved.'); return false; }
    const result = await supabase.from('offers').insert(items.map(item => ({ store, household_id: household, title: item.title.trim().slice(0, 200), brand: item.brand?.trim().slice(0, 120) ?? '', quantity_text: item.quantity_text?.trim().slice(0, 160) ?? '', ...(item.photo ? { photo: item.photo } : {}), price_cents: item.price_cents, valid_from: validFrom, valid_to: validTo, category: foodGroup(item.title, item.brand) }))).select(columns);
    if (result.error) { setError('Could not save these offers. Check the prices and dates, then try again.'); return false; }
    if (current.current !== scope) return false;
    const added = currentOffers(result.data as Offer[], offerWeek().today);
    setRows(previous => [...previous, ...added]);
    void load();
    return true;
  });

  const removeOffer = (offer: Offer) => mutate(async () => {
    const result = await supabase.from('offers').delete().eq('id', offer.id).eq('origin', 'screenshot');
    if (result.error) { setError('Could not remove this offer. Please try again.'); return false; }
    if (current.current !== scope) return false;
    setRows(previous => previous.filter(row => row.id !== offer.id));
    return true;
  });

  return { offers: inScope ? rows : [], expired: inScope ? expired : [], favorites: inScope ? favorites : [], matches, latestRun, loading: loading && !loaded, loaded, busy, error, reload: load, saveFavorite, decideMatch, saveScreenshotOffers, removeOffer };
}
export type OffersState = ReturnType<typeof useOffers>;
