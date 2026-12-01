import { useState } from 'react';
import type { PurchaseChange, SharedShoppingState } from '../shared/useSharedShopping';
import { packLabel, productKey } from './purchasePlan';
import { offerWeek } from './useOffers';

export default function PurchasePreview({ entries, shopping, close, onSaved }: {
  entries: PurchaseChange[];
  shopping: SharedShoppingState;
  close: () => void;
  onSaved?: () => void;
}) {
  const [choices, setChoices] = useState<Record<number, boolean>>({});
  const [names, setNames] = useState<Record<number, string>>({});
  const today = offerWeek().today;
  const used = new Set<string>();
  let conflicts = false;
  const rows = entries.map((entry, index) => {
    const name = (names[index] ?? entry.name).trim();
    const key = productKey(name);
    const exact = shopping.items.find(item => !item.bought && item.category === 'Home' && productKey(item.name) === key);
    const related = !exact && entry.favoriteId && shopping.items.find(item => !item.bought && item.category === 'Home' && item.favorite_id === entry.favoriteId);
    const existing = exact || related || null;
    const selected = choices[index] ?? (!existing && (entry.selectedByUser || !!entry.plan.need || entry.plan.packs.length > 0));
    const target = existing ? productKey(existing.name) : key;
    const invalid = selected && (!name || used.has(target));
    if (selected) used.add(target);
    conflicts ||= invalid;
    return { entry, index, name, existing, selected, invalid };
  });
  const changes = rows.filter(row => row.selected).map(({ entry, name, existing }) => ({
    ...entry, name: existing?.name ?? name, existingId: existing?.id,
    existingNotes: existing?.notes, existingPlan: existing?.purchase_plan ?? null,
  }));
  return <div className="shopping-detail-overlay"><section className="shopping-detail-card offer-import" role="dialog" aria-modal="true" aria-labelledby="purchase-preview-title">
    <h2 id="purchase-preview-title">Review shopping</h2>
    <div className="offer-preview-items">{rows.map(({ entry, index, name, existing, selected, invalid }) => <div className="offer-brochure" key={index}>
      <label><input type="checkbox" checked={selected} onChange={event => setChoices({ ...choices, [index]: event.target.checked })} /> {entry.name}</label>
      {entry.notes && <small>{entry.notes}</small>}
      {entry.plan.packs.map(pack => <small key={pack.offerId}>{packLabel(pack, today)}</small>)}
      {existing && <small>Already on the list: {existing.name}{existing.notes ? ` · ${existing.notes}` : ''}. Selecting this replaces the purchase plan for this item.</small>}
      {!entry.plan.need && !entry.plan.packs.length && <small>Quantity is unclear. Review and select this item individually.</small>}
      {invalid && <small role="alert">This item is selected twice. Change a name or deselect one.</small>}
      {(invalid || (!entry.plan.need && !entry.plan.packs.length)) && <input aria-label={`List name for ${entry.name}`} value={name} maxLength={200} onChange={event => setNames({ ...names, [index]: event.target.value })} />}
    </div>)}</div>
    {shopping.error && <p role="alert">{shopping.error}</p>}
    <div className="shopping-edit-actions">
      <button type="button" className="primary" disabled={!changes.length || conflicts || shopping.busy || !shopping.household} onClick={() => void shopping.savePurchasePreview(changes).then(saved => { if (saved) { onSaved?.(); close(); } })}>Save to shopping list</button>
      <button type="button" className="text-action" disabled={shopping.busy} onClick={close}>Close</button>
    </div>
  </section></div>;
}
