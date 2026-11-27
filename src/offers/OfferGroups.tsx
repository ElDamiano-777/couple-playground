import type { ReactNode } from 'react';
import { storeNames, type StoreId } from '../../supabase/functions/_shared/offerMatching';
import type { Offer } from './useOffers';

export default function OfferGroups<T>({ entries, offerFor, render }: {
  entries: T[];
  offerFor: (entry: T) => Offer;
  render: (entry: T) => ReactNode;
}) {
  const stores = new Map<StoreId, Map<string, T[]>>();
  for (const entry of entries) {
    const offer = offerFor(entry);
    const groups = stores.get(offer.store) ?? new Map<string, T[]>();
    stores.set(offer.store, groups);
    const group = groups.get(offer.category) ?? [];
    groups.set(offer.category, group);
    group.push(entry);
  }
  return <div className="offer-store-groups">{[...stores].sort(([a], [b]) => storeNames[a].localeCompare(storeNames[b], 'de')).map(([store, groups]) =>
    <section key={store} className="offer-store-group">
      <h3>{storeNames[store]}</h3>
      {[...groups].sort(([a], [b]) => a.localeCompare(b, 'de')).map(([group, rows]) =>
        <section key={group}><h4>{group}</h4><div className="offer-list">{rows.map(render)}</div></section>)}
    </section>)}</div>;
}
