import { useState } from 'react';
import { ProductIllustration, productIllustrationKind } from '../shared/ProductIllustration';
import type { FolderEntry } from '../collections/useFolderEntries';
import { foodGroup } from '../../supabase/functions/_shared/foodOffers';
import { displayOfferPhoto, offerThumbnail } from './offerThumbnail';
import type { MealPlanState } from '../meals/useMealPlan';
import PurchasePreview from './PurchasePreview';
import DiscoverRecipes from './DiscoverRecipes';
import type { FolderEntriesState } from '../collections/useFolderEntries';
import { hasPriceCondition, offerPack, parseAmount, productKey } from './purchasePlan';
import type { PurchaseChange, SharedShoppingState } from '../shared/useSharedShopping';
import { euro, storeNames, type StoreId } from '../../supabase/functions/_shared/offerMatching';
import { readBrochureScreenshots, type OfferCandidate } from './brochureText';
import { automaticStores, brochureLinks, isoDate, offerWeek, screenshotStores, type Offer, type OfferMatch, type OffersState } from './useOffers';
import './offers.css';

const stores: StoreId[] = [...automaticStores, ...screenshotStores];
const pageSize = 40;

// "Sat 21.11." – English weekday, German day.month like the brochures.
function shortDate(iso: string) {
  const date = new Date(`${iso}T12:00:00`);
  return `${date.toLocaleDateString('en-GB', { weekday: 'short' })} ${String(date.getDate()).padStart(2, '0')}.${String(date.getMonth() + 1).padStart(2, '0')}.`;
}
// Kaufland writes "1 kg = 1.66"; show German decimals like the prices.
const germanDecimals = (text: string) => text.replace(/(\d)\.(\d{2})(?!\d)/g, '$1,$2');
export function validity(offer: Pick<Offer, 'valid_from' | 'valid_to'>, today = offerWeek().today) {
  return offer.valid_to < today ? 'Expired' : offer.valid_from > today ? `Upcoming · from ${shortDate(offer.valid_from)}` : `Active · until ${shortDate(offer.valid_to)}`;
}
const sameText = (a: string, b: string) => a.trim().toLocaleLowerCase('de-DE') === b.trim().toLocaleLowerCase('de-DE');

function OfferArt({ offer }: { offer: Offer }) {
  const [failedPhotos, setFailedPhotos] = useState<string[]>([]);
  const original = displayOfferPhoto(offer.photo);
  const larger = original?.replace(/^(https:\/\/dm\.emea\.cms\.aldi\.cx\/is\/image\/aldiprodeu\/product\/jpg\/scaleWidth\/)232\//, (_, prefix: string) => `${prefix}464/`);
  const source = larger && !failedPhotos.includes(larger) ? larger : original && !failedPhotos.includes(original) ? original : null;
  const fallback: Record<string, string> = { 'Fruit & Vegetables': 'vegetables', 'Meat & Poultry': 'meat', 'Fish & Seafood': 'fish', 'Dairy & Eggs': 'milk', Bakery: 'bread', Pantry: 'pasta', 'Sweets & Snacks': 'snacks', 'Ice Cream & Frozen Food': 'ice', 'Ready Meals': 'food', 'Non-alcoholic Drinks': 'water', 'Coffee & Tea': 'coffee', 'Household Supplies': 'cleaning spray', 'Pet Products': 'pet food' };
  const illustration = productIllustrationKind(offer.title) === 'unknown' ? (fallback[offer.category] ?? '') : offer.title;
  return <span className="offer-art">{source
    ? <img src={source} loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setFailedPhotos(previous => [...previous, source])} alt={offer.title} />
    : <ProductIllustration name={illustration} />}</span>;
}

function OfferCard({ offer, offers, shopping, match, preview }: {
  offer: Offer; offers: OffersState; shopping: SharedShoppingState; match?: OfferMatch; preview: (entries: PurchaseChange[]) => void;
}) {
  const [details, setDetails] = useState(false);
  const favorite = match?.confidence === 'sure' ? match.favorite : undefined;
  const saved = !!favorite || offers.favorites.some(row => sameText(row.name, offer.title) && sameText(row.brand, offer.brand));
  const signedIn = !!shopping.household;
  const priceCondition = hasPriceCondition(offer);
  const hasSavings = !priceCondition && !!offer.regular_price_cents && offer.regular_price_cents > offer.price_cents;
  const upcoming = offer.valid_from > offerWeek().today;
  const matchingItem = shopping.items.some(item => !item.bought && item.purchase_plan?.packs.some(pack => pack.offerId === offer.id));
  return <article className={`offer-card${match ? ` offer-card-match offer-card-${match.confidence}` : ''}`}>
    <OfferArt offer={offer} />
    <div className="offer-copy">
      {match && match.confidence !== 'sure' && <span className="offer-match-label">{match.confidence === 'alternative' ? 'Alternative' : 'Possible match'} · {[match.favorite.name, match.favorite.flavor].filter(Boolean).join(' · ')}</span>}
      <button type="button" className="offer-title" onClick={() => setDetails(true)} aria-label={`View details for ${offer.title}`}>{offer.title}</button>
      <small>{[offer.brand, offer.quantity_text].filter(Boolean).join(' · ')}</small>
      <small className="offer-meta"><span className="offer-store" data-store={offer.store}>{storeNames[offer.store]}</span> <span className="offer-validity" data-upcoming={upcoming}>{validity(offer)}</span>{offer.base_price_text ? ` · ${germanDecimals(offer.base_price_text)}` : ''}</small>
    </div>
    <div className="offer-side">
      <strong className="offer-price">{euro(offer.price_cents)}</strong>{priceCondition && <small>Check conditions</small>}
      {offer.regular_price_cents && offer.regular_price_cents > offer.price_cents && <del className="offer-regular" aria-label={`Regular price ${euro(offer.regular_price_cents)}`}>{euro(offer.regular_price_cents)}</del>}
      {hasSavings && offer.regular_price_cents && <><span className="offer-discount">−{Math.round(100 * (offer.regular_price_cents - offer.price_cents) / offer.regular_price_cents)}%</span><small className="offer-saving">Save {euro(offer.regular_price_cents - offer.price_cents)}</small></>}
    </div>
    <div className="offer-actions">
      <button type="button" className="offer-add" disabled={!signedIn || matchingItem || shopping.busy || priceCondition || offer.valid_to < offerWeek().today} onClick={() => preview([{
        name: offer.title, notes: '', favoriteId: favorite?.id,
        plan: { need: parseAmount(offer.quantity_text), packs: [offerPack(offer)], group: offer.category },
      }])}>{matchingItem ? 'On list ✓' : '+ Add to list'}</button>
      <button type="button" className="offer-favorite" aria-pressed={saved} aria-label={saved ? 'Saved as favorite' : 'Save as favorite'} disabled={!signedIn || saved || offers.busy || match?.confidence === 'maybe'} onClick={() => void offers.saveFavorite(offer)}>{saved ? '♥' : '♡'}</button>
      {match?.confidence === 'maybe' && <>
        <button type="button" className="offer-reject" disabled={offers.busy} onClick={() => void offers.decideMatch(match, true)}>Match</button>
        <button type="button" className="offer-reject" disabled={offers.busy} onClick={() => void offers.decideMatch(match, false)}>Not a match</button>
      </>}
      {offer.origin === 'screenshot' && <button type="button" className="offer-reject" disabled={offers.busy} onClick={() => { if (window.confirm(`Remove ${offer.title} from this week’s offers?`)) void offers.removeOffer(offer); }}>Remove</button>}
    </div>
    {details && <div className="shopping-detail-overlay" onClick={() => setDetails(false)}><section className="shopping-detail-card offer-detail" role="dialog" aria-modal="true" aria-label="Offer details" onClick={event => event.stopPropagation()}>
      <button type="button" className="text-action" onClick={() => setDetails(false)}>Close</button>
      <OfferArt offer={offer} /><h2>{offer.title}</h2><p>{[offer.brand, offer.quantity_text].filter(Boolean).join(' · ')}</p><p>{storeNames[offer.store]} · {validity(offer)}</p><p>{euro(offer.price_cents)}{offer.base_price_text ? ` · ${germanDecimals(offer.base_price_text)}` : ''}</p>
    </section></div>}
  </article>;
}

type Draft = OfferCandidate & { keep: boolean; price: string; brand: string; quantity: string; photo?: string };

function ScreenshotImport({ store, offers, onClose }: { store: StoreId; offers: OffersState; onClose: () => void }) {
  const week = offerWeek();
  const [reading, setReading] = useState(false);
  const [photoPending, setPhotoPending] = useState(false);
  const [message, setMessage] = useState('');
  const [drafts, setDrafts] = useState<Draft[] | null>(null);
  const saturday = new Date(`${week.sunday}T12:00:00`); saturday.setDate(saturday.getDate() - 1);
  // Brochures run until Saturday; on Sunday the screenshot is for the coming days.
  const [from, setFrom] = useState(week.today);
  const [to, setTo] = useState(isoDate(saturday) < week.today ? week.sunday : isoDate(saturday));
  async function read(files: FileList | null) {
    if (!files?.length) return;
    setReading(true); setMessage('');
    try {
      const found = await readBrochureScreenshots([...files].slice(0, 5));
      setDrafts(found.map(item => ({ ...item, keep: !!foodGroup(item.title), brand: '', quantity: '', price: (item.price_cents / 100).toFixed(2).replace('.', ',') })));
      if (!found.length) setMessage('No products with a price found. Try a sharper screenshot of one brochure page.');
    } catch { setMessage('Could not read the screenshot. Check your connection and try again.'); }
    finally { setReading(false); }
  }
  const valid = (draft: Draft) => draft.title.trim().length >= 2 && !!foodGroup(draft.title, draft.brand) && Number(draft.price.replace(',', '.')) > 0 && /^\d{1,4}([.,]\d{1,2})?$/.test(draft.price.trim());
  const chosen = drafts?.filter(draft => draft.keep) ?? [];
  async function save() {
    if (!chosen.length || chosen.some(draft => !valid(draft)) || to < from) return;
    const items = chosen.map(draft => ({ title: draft.title, brand: draft.brand, quantity_text: draft.quantity, photo: draft.photo, price_cents: Math.round(Number(draft.price.trim().replace(',', '.')) * 100) }));
    if (await offers.saveScreenshotOffers(store, items, from, to)) onClose();
  }
  const update = (index: number, change: Partial<Draft>) => setDrafts(previous => previous && previous.map((draft, position) => position === index ? { ...draft, ...change } : draft));
  async function selectPhoto(index: number, file?: File) {
    if (!file) return;
    setPhotoPending(true); setMessage('');
    try { update(index, { photo: await offerThumbnail(file) }); }
    catch { setMessage('Could not process this product photo.'); }
    finally { setPhotoPending(false); }
  }
  return <div className="shopping-detail-overlay"><section className="shopping-detail-card offer-import" role="dialog" aria-modal="true" aria-labelledby="offer-import-title">
    <h2 id="offer-import-title">{storeNames[store]} brochure</h2>
    {!drafts && <>
      <p className="offer-import-help">1. Open the {storeNames[store]} brochure for Düren. 2. Take screenshots of the pages you like. 3. Pick them here. You check every product before it is saved.</p>
      <a className="offer-brochure-link" href={brochureLinks[store]} target="_blank" rel="noreferrer">Open {storeNames[store]} brochure ↗</a>
      <label className="primary offer-file">{reading ? 'Reading screenshots…' : 'Choose screenshots'}<input type="file" accept="image/*" multiple disabled={reading} onChange={event => void read(event.target.files)} /></label>
    </>}
    {drafts && <>
      <p className="offer-import-help">Untick what is wrong and fix names or prices. Only ticked products are saved, for your home only.</p>
      <div className="offer-import-list">{drafts.map((draft, index) => <div className={`offer-import-row${valid(draft) ? '' : ' offer-import-invalid'}`} key={index}>
        <input type="checkbox" aria-label={`Keep ${draft.title}`} checked={draft.keep} onChange={event => update(index, { keep: event.target.checked })} />
        <input aria-label="Product name" value={draft.title} maxLength={200} onChange={event => update(index, { title: event.target.value })} />
        <input aria-label="Price in euro" inputMode="decimal" value={draft.price} onChange={event => update(index, { price: event.target.value })} />
        <input aria-label="Brand" placeholder="Brand" value={draft.brand} maxLength={120} onChange={event => update(index, { brand: event.target.value })} />
        <input aria-label="Pack size" placeholder="Pack size, e.g. 250 g" value={draft.quantity} maxLength={160} onChange={event => update(index, { quantity: event.target.value })} />
        <label className="offer-photo-upload">{draft.photo ? <img src={draft.photo} alt="Product preview" /> : 'Add product photo'}
          <input type="file" accept="image/*" disabled={photoPending || offers.busy} aria-label={`Product photo for ${draft.title}`} onChange={event => void selectPhoto(index, event.target.files?.[0])} />
        </label>
        {!foodGroup(draft.title, draft.brand) && <small>Food not recognized</small>}
      </div>)}</div>
      <div className="offer-import-dates"><label>Valid from<input type="date" value={from} onChange={event => setFrom(event.target.value)} /></label><label>until<input type="date" value={to} min={from} onChange={event => setTo(event.target.value)} /></label></div>
    </>}
    {(message || offers.error) && <p className="feedback error-message" role="alert">{message || offers.error}</p>}
    <div className="shopping-edit-actions">
      {drafts && <button type="button" className="primary" disabled={offers.busy || photoPending || !chosen.length || chosen.some(draft => !valid(draft)) || to < from} onClick={() => void save()}>Save {chosen.length} {chosen.length === 1 ? 'offer' : 'offers'}</button>}
      <button type="button" className="text-action" disabled={offers.busy || reading} onClick={onClose}>Cancel</button>
    </div>
  </section></div>;
}

const categoryIcons: Record<string, string> = {
  'Fruit & Vegetables': 'vegetables', 'Meat & Poultry': 'chicken', 'Fish & Seafood': 'fish',
  'Dairy & Eggs': 'milk', Bakery: 'bread', Pantry: 'pasta', 'Sweets & Snacks': 'snacks',
  'Ice Cream & Frozen Food': 'ice', 'Ready Meals': 'food', 'Non-alcoholic Drinks': 'water', 'Coffee & Tea': 'coffee', 'Household Supplies': 'cleaning spray', 'Pet Products': 'pet food', Other: '',
};
const discount = (offer: Offer) => offer.regular_price_cents && offer.regular_price_cents > offer.price_cents && !hasPriceCondition(offer)
  ? (offer.regular_price_cents - offer.price_cents) / offer.regular_price_cents : null;

export default function Offers({ offers, shopping, collections, recipes, recipesLoading, meals, onBack, backLabel }: { offers: OffersState; shopping: SharedShoppingState; collections: FolderEntriesState; recipes: FolderEntry[]; recipesLoading: boolean; meals: MealPlanState; onBack: () => void; backLabel: string }) {
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [purchase, setPurchase] = useState<PurchaseChange[] | null>(null);
  const [showFavorites, setShowFavorites] = useState(false);
  const [store, setStore] = useState<StoreId | null>(null);
  const [category, setCategory] = useState('');
  const [subcategory, setSubcategory] = useState('');
  const [period, setPeriod] = useState<'now' | 'soon'>('now');
  const [search, setSearch] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [sort, setSort] = useState('relevance');
  const [layout, setLayout] = useState<'grid' | 'list'>('grid');
  const [shown, setShown] = useState(pageSize);
  const [importing, setImporting] = useState<StoreId | null>(null);
  const today = offerWeek().today;
  const periodOffers = offers.allOffers.filter(offer => offer.valid_to >= today && (period === 'now' ? offer.valid_from <= today : offer.valid_from > today));
  const query = search.trim().toLocaleLowerCase('de-DE');
  const eligible = periodOffers.filter(offer => (!store || offer.store === store)
    && (!query || `${offer.brand} ${offer.title} ${offer.quantity_text}`.toLocaleLowerCase('de-DE').includes(query))
    && (!minPrice || offer.price_cents >= Number(minPrice.replace(',', '.')) * 100)
    && (!maxPrice || offer.price_cents <= Number(maxPrice.replace(',', '.')) * 100));
  const inCategory = eligible.filter(offer => !category || offer.category === category);
  const filtered = inCategory.filter(offer => !subcategory || offer.subcategory === subcategory);
  const subcategories = [...new Set(inCategory.map(offer => offer.subcategory).filter((value): value is string => !!value))].sort();
  const list = [...filtered].sort((a, b) => sort === 'price' ? a.price_cents - b.price_cents
    : sort === 'discount' ? (discount(b) ?? -1) - (discount(a) ?? -1)
    : a.title.localeCompare(b.title, 'de'));
  const filteredIds = new Set(filtered.map(offer => offer.id));
  const matches = offers.allMatches.filter(match => filteredIds.has(match.offer.id));
  const favorites = matches.filter(match => match.confidence === 'sure');
  const suggestions = matches.filter(match => match.confidence !== 'sure');
  const byOffer = new Map(matches.map(match => [match.offer.id, match]));
  function reset() { setStore(null); setCategory(''); setSubcategory(''); setPeriod('now'); setSearch(''); setMinPrice(''); setMaxPrice(''); setSort('relevance'); setShown(pageSize); }
  const renderCard = (offer: Offer, key = offer.id, match = byOffer.get(offer.id)) => <OfferCard key={key} offer={offer} offers={offers} shopping={shopping} match={match} preview={setPurchase} />;
  return <section className="preview-page offers-page">
    <button className="text-action navigation-back" onClick={onBack}>← {backLabel}</button>
    <p className="eyebrow">Düren · Germany</p><h1>Offers<span>.</span></h1>
    {(offers.error || shopping.error) && <p className="feedback error-message" role="alert">{offers.error || shopping.error}</p>}
    {shopping.notice && <p className="feedback" role="status">{shopping.notice}</p>}
    {automaticStores.filter(id => offers.latestRun[id]?.status === 'failed').map(id => <p className="notice" key={id}>{storeNames[id]} offers could not be updated. Please check the brochure.</p>)}
    {offers.loading && <p className="home-empty">Loading offers…</p>}
    <details className="offer-info"><summary>About offer updates</summary><p>Lidl, REWE, Netto and EDEKA update every Monday. Kaufland and ALDI SÜD update on Monday and Thursday. ALDI SÜD end dates may be estimates. Check the brochure before shopping.</p>{automaticStores.map(id => <p key={id}>{storeNames[id]}: {offers.lastSuccess[id] ? `Last updated ${new Date(offers.lastSuccess[id]!).toLocaleDateString('en-GB', { timeZone: 'Europe/Berlin', day: 'numeric', month: 'short', year: 'numeric' })}` : 'No successful update available'}</p>)}</details>
    <label className="shopping-search-label" htmlFor="offer-search">Search products and brands</label>
    <div className="shopping-search offer-search"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/></svg><input id="offer-search" type="search" placeholder="Search products and brands" value={search} onChange={event => { setSearch(event.target.value); setShown(pageSize); }} /></div>
    <div className="offer-market-grid" role="group" aria-label="Supermarkets">{([null, ...stores] as const).map(id => {
      const count = id ? periodOffers.filter(offer => offer.store === id).length : periodOffers.length;
      const unavailable = id && !count && (screenshotStores.includes(id) || !offers.lastSuccess[id]);
      return <button type="button" data-store={id ?? 'all'} aria-pressed={store === id} key={id ?? 'all'} onClick={() => { setStore(id); setShown(pageSize); }}><strong className="offer-market-wordmark">{id && <img className="offer-market-logo" src={`${import.meta.env.BASE_URL}retailers/${id}.${id === 'lidl' ? 'svg' : 'png'}`} alt="" onError={event => { event.currentTarget.hidden = true; }} />}{id ? storeNames[id] : 'All stores'}</strong><small>{unavailable ? 'Data unavailable' : `${count} offers`}</small></button>;
    })}</div>
    <div className="offer-period" role="group" aria-label="Offer availability"><button type="button" aria-pressed={period === 'now'} onClick={() => { setPeriod('now'); setShown(pageSize); }}>Available now</button><button type="button" aria-pressed={period === 'soon'} onClick={() => { setPeriod('soon'); setShown(pageSize); }}>Coming soon</button></div>
    <section className="offer-favorites" aria-labelledby="offer-favorites-title"><h2 className="offer-heading" id="offer-favorites-title">Favorites on offer <span>{favorites.length}</span></h2>
      {favorites.length ? <div className="offer-favorite-list">{(showFavorites ? favorites : favorites.slice(0, 4)).map(match => renderCard(match.offer, `${match.favorite.id}:${match.offer.id}`, match))}</div> : <p className="home-empty">No favorite offers match these filters.</p>}
      {favorites.length > 4 && <button type="button" className="offer-more" onClick={() => setShowFavorites(!showFavorites)}>{showFavorites ? 'Show fewer favorites' : 'Show all favorites'}</button>}
      {suggestions.length > 0 && <details><summary>Review similar offers ({suggestions.length})</summary><div className="offer-product-grid">{suggestions.map(match => renderCard(match.offer, `${match.favorite.id}:${match.offer.id}`, match))}</div></details>}
    </section>
    <section aria-labelledby="offer-categories-title"><h2 className="offer-heading" id="offer-categories-title">Browse categories</h2><div className="offer-category-grid">{Object.entries(categoryIcons).map(([name, icon]) => <button type="button" data-category={name} aria-pressed={category === name} key={name} onClick={() => { setCategory(category === name ? '' : name); setSubcategory(''); setShown(pageSize); }}><span><ProductIllustration name={icon} /></span>{name}<small aria-hidden="true">{eligible.filter(offer => offer.category === name).length}</small></button>)}</div></section>
    <section aria-labelledby="offer-catalog-title">{category && subcategories.length > 0 && <div className="offer-subcategories" role="group" aria-label="Subcategories"><button type="button" aria-pressed={!subcategory} onClick={() => { setSubcategory(''); setShown(pageSize); }}>All <small>{inCategory.length}</small></button>{subcategories.map(name => <button type="button" key={name} aria-pressed={subcategory === name} onClick={() => { setSubcategory(name); setShown(pageSize); }}>{name} <small>{inCategory.filter(offer => offer.subcategory === name).length}</small></button>)}</div>}<div className="offer-catalog-heading"><h2 className="offer-heading" id="offer-catalog-title">Product catalog <span>{list.length}</span></h2><button type="button" onClick={reset}>Reset filters</button></div>
      <div className="offer-toolbar"><button type="button" className="offer-filter-button" aria-expanded={filtersOpen} aria-controls="offer-filter-panel" onClick={() => setFiltersOpen(!filtersOpen)}>Filters{(minPrice || maxPrice || sort !== 'relevance') ? ' •' : ''}</button><div className="offer-view-toggle" role="group" aria-label="View style"><button type="button" aria-label="Grid view" aria-pressed={layout === 'grid'} onClick={() => setLayout('grid')}>▦</button><button type="button" aria-label="List view" aria-pressed={layout === 'list'} onClick={() => setLayout('list')}>☰</button></div></div>
      {(store || category || search || minPrice || maxPrice || sort !== 'relevance' || period !== 'now') && <p className="offer-active-filters">Active: {[store && storeNames[store], category, subcategory, search && `“${search}”`, minPrice && `Min €${minPrice}`, maxPrice && `Max €${maxPrice}`, sort !== 'relevance' && `Sort: ${sort}`, period === 'soon' && 'Coming soon'].filter(Boolean).join(' · ')}</p>}
      {filtersOpen && <div className="offer-filter-panel" id="offer-filter-panel"><label>Min €<input inputMode="decimal" value={minPrice} onChange={event => setMinPrice(event.target.value)} /></label><label>Max €<input inputMode="decimal" value={maxPrice} onChange={event => setMaxPrice(event.target.value)} /></label><label>Sort<select value={sort} onChange={event => setSort(event.target.value)}><option value="relevance">Relevance</option><option value="price">Price</option><option value="discount">Discount</option></select></label><button type="button" onClick={() => setFiltersOpen(false)}>Done</button></div>}
      {list.length ? <div className={layout === 'grid' ? 'offer-product-grid' : 'offer-product-list'}>{list.slice(0, shown).map(offer => renderCard(offer))}</div> : <p className="home-empty">No offers match these filters.</p>}
      {list.length > shown && <button type="button" className="offer-more" onClick={() => setShown(value => value + pageSize)}>Show more ({list.length - shown})</button>}
    </section>
    <DiscoverRecipes offers={offers.offers} shopping={shopping} meals={meals} recipes={recipes} save={collections.addDiscoveredRecipe} preview={setPurchase} />
    <details className="offer-catalog"><summary>Brochures and import tools</summary>{stores.map(id => <div className="offer-brochure" key={id}><strong>{storeNames[id]}</strong><a href={brochureLinks[id]} target="_blank" rel="noreferrer">Open brochure ↗</a>{shopping.household && <button type="button" onClick={() => setImporting(id)}>Add screenshot</button>}</div>)}</details>
    {purchase && <PurchasePreview entries={purchase} shopping={shopping} close={() => setPurchase(null)} />}
    {importing && <ScreenshotImport store={importing} offers={offers} onClose={() => setImporting(null)} />}
  </section>;
}

/** Top of the Shopping page: hidden until offers exist. */
export function OffersStrip({ offers, onOpen }: { offers: OffersState; onOpen: () => void }) {
  if (!offers.offers.length) return null;
  const favorites = new Set(offers.matches.filter(match => match.confidence === 'sure').map(match => match.favorite.id)).size;
  const storesWithOffers = new Set(offers.offers.map(offer => offer.store)).size;
  return <button type="button" className="offers-strip" onClick={onOpen}>
    <span className="offers-strip-badge" aria-hidden="true">%</span>
    <span className="offers-strip-copy"><strong>This week’s offers</strong><small>{storesWithOffers} {storesWithOffers === 1 ? 'store' : 'stores'}{favorites ? ` · ${favorites} ${favorites === 1 ? 'favorite' : 'favorites'} on offer` : ` · ${offers.offers.length} offers`}</small></span>
    <span className="home-arrow" aria-hidden="true">›</span>
  </button>;
}

/** Home card: only rendered when a saved Favorite is on Offer. */
export function HomeOffersCard({ offers, onOpen }: { offers: OffersState; onOpen: () => void }) {
  const sure = offers.matches.filter(match => match.confidence === 'sure');
  const best = sure.filter((match, index) => sure.findIndex(other => other.favorite.id === match.favorite.id) === index);
  if (!best.length) return null;
  return <section className="dashboard-card dashboard-active home-offers" aria-labelledby="home-offers-title">
    <div className="home-card-header"><h2 id="home-offers-title"><span className="dashboard-icon offers-icon" aria-hidden="true">%</span>{best.length} {best.length === 1 ? 'favorite' : 'favorites'} on offer</h2><button className="home-view-all" onClick={onOpen}>View all</button></div>
    <div className="home-offer-list">{best.slice(0, 2).map(match => <button type="button" className="home-offer" key={match.favorite.id} onClick={onOpen}><span><strong>{match.offer.title}</strong><small>{storeNames[match.offer.store]} · {validity(match.offer)}</small></span><b>{euro(match.offer.price_cents)}</b></button>)}</div>
  </section>;
}
