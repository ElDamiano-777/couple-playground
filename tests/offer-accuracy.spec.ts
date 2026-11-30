import { expect, test } from '@playwright/test';
import { classifyOffer, foodGroup, isRestrictedOffer } from '../supabase/functions/_shared/foodOffers';
import { matchFavorites } from '../supabase/functions/_shared/offerMatching';
import { currentOffers } from '../src/offers/useOffers';

test('product categories follow the product and known storage, not ingredients', () => {
  for (const [title, source, expected] of [
    ['Schweinebraten', 'Obst, Gemüse, Pflanzen', 'Meat & Poultry'],
    ['Schweinerippchen', '', 'Meat & Poultry'], ['Flammkuchen', 'Tiefkühlkost', 'Ice Cream & Frozen Food'],
    ['Flammkuchen', '', 'Ready Meals'], ['Erdbeer Dessert', '', 'Dairy & Eggs'],
    ['Äpfel', '', 'Fruit & Vegetables'], ['Lachsfilet', '', 'Fish & Seafood'],
    ['Gouda', 'Molkereiprodukte, Fette', 'Dairy & Eggs'], ['Mystery product', '', 'Other'],
  ]) expect(foodGroup(title, '', source), title).toBe(expected);
  expect(foodGroup('Adventsgesteck', '', 'Obst, Gemüse, Pflanzen')).toBeNull();
});

test('deduplication retains different sizes and excludes past offers from current results', () => {
  const base = { id: '1', store: 'kaufland' as const, origin: 'import' as const, household_id: null, title: 'Gouda', brand: 'Test', quantity_text: '200 g', price_cents: 199, regular_price_cents: null, base_price_text: '', category: 'Molkereiprodukte, Fette', valid_from: '2026-11-23', valid_to: '2026-11-29' };
  const rows = [base, { ...base, id: '2' }, { ...base, id: '3', quantity_text: '400 g' }, { ...base, id: '4', valid_to: '2026-11-25' }];
  expect(currentOffers(rows, '2026-11-27', '2026-11-29').map(row => row.id)).toEqual(['1', '3']);
  expect(currentOffers(rows, '2026-11-27', '2026-11-29', true)).toHaveLength(3);
});

test('broad favorites do not match category words and specific branded products do', () => {
  const offer = { id: 'a', store: 'aldi_sued' as const, title: 'Gouda', brand: 'Test', price_cents: 199 };
  expect(matchFavorites([offer], [{ id: '1', name: 'Gouda', brand: 'Test' }])[0].confidence).toBe('sure');
  expect(matchFavorites([{ ...offer, title: 'Meat' }], [{ id: '2', name: 'Meat', brand: 'Test' }])).toHaveLength(0);
});


test('restricted products are excluded without hiding alcohol-free options', () => {
  expect(isRestrictedOffer('Rotwein')).toBe(true);
  expect(isRestrictedOffer('Zigaretten')).toBe(true);
  expect(isRestrictedOffer('Bier alkoholfrei')).toBe(false);
  expect(isRestrictedOffer('Weinessig')).toBe(false);
  expect(isRestrictedOffer('Schweinebraten')).toBe(false);
});


test('product type wins over fruit, vegetable, and flavor words', () => {
  const examples = [
    ['Frische Erdbeeren', 'Obst, Gemüse, Pflanzen', 'Fruit & Vegetables'],
    ['Erdbeerjoghurt', '', 'Dairy & Eggs'], ['Strawberry yogurt', '', 'Dairy & Eggs'],
    ['Kräuter- oder Früchtetee, Waldbeere 141 g', 'Markenartikel', 'Coffee & Tea'],
    ['Früchtetee Apfel', '', 'Coffee & Tea'], ['Apfelsaft', 'Getränke, Spirituosen', 'Non-alcoholic Drinks'],
    ['Schokolade mit Nüssen', '', 'Sweets & Snacks'], ['Gemüsepizza', '', 'Ready Meals'],
    ['Gemüsepizza', 'Tiefkühlkost', 'Ice Cream & Frozen Food'], ['Tomatensauce', '', 'Pantry'],
    ['Frucht-Eiscreme', '', 'Ice Cream & Frozen Food'], ['Fischstäbchen', '', 'Ice Cream & Frozen Food'],
    ['Waschmittel mit Apfelduft', 'Haushalt & Reinigung', 'Household Supplies'],
    ['Katzenfutter mit Lachs', 'Tiernahrung', 'Pet Products'], ['Erdbeerüberraschung', 'Markenartikel', 'Other'],
    ['Froop 150 g, Erdbeere', 'Gekühlte Produkte', 'Other'], ['Samt 270 g, Erdbeere', 'Markenartikel', 'Other'],
    ['Brasilianische Mini-Wassermelone', 'Obst, Gemüse, Pflanzen', 'Fruit & Vegetables'],
    ['Pizza- & Pasta- oder Auflauf-Genuss', 'Molkereiprodukte, Fette', 'Dairy & Eggs'],
    ['Milchschnitte', 'Markenartikel', 'Sweets & Snacks'],
    ['Tomaten, Pizzasauce oder Tomatenmark', 'Feinkost, Konserven', 'Other'],
  ];
  for (const [title, source, expected] of examples) expect(foodGroup(title, '', source), title).toBe(expected);
  expect(foodGroup('Froop 150 g, Erdbeere', 'MÜLLER', 'Gekühlte Produkte')).toBe('Dairy & Eggs');
  expect(foodGroup('Samt 270 g, Erdbeere', 'SCHWARTAU', 'Markenartikel')).toBe('Pantry');
});


test('specific product taxonomy does not mistake flavors for fresh produce', () => {
  const examples = [
    ['Soft Cake Orange', 'Griesson', 'Sweets & Snacks', 'Cookies'], ['Nutella B-Ready', '', 'Sweets & Snacks', 'Chocolate'],
    ['Biscoff', 'Lotus', 'Sweets & Snacks', 'Cookies'], ['Knoppers Minis', '', 'Sweets & Snacks', 'Waffles'],
    ['Fruchtjoghurt', '', 'Dairy & Eggs', 'Yogurt'], ['Mango-Lassi', '', 'Dairy & Eggs', 'Yogurt'],
    ['Gewürzquark', '', 'Dairy & Eggs', 'Quark'], ['Fresh oranges', '', 'Fruit & Vegetables', 'Fresh Fruit'],
    ['Fresh lemons', '', 'Fruit & Vegetables', 'Fresh Fruit'], ['Fresh apples', '', 'Fruit & Vegetables', 'Fresh Fruit'],
    ['Kiwi', '', 'Fruit & Vegetables', 'Fresh Fruit'], ['Oliven-Mix', '', 'Pantry', 'Antipasti'],
  ];
  for (const [title, brand, category, subcategory] of examples) expect(classifyOffer(title, brand), title).toMatchObject({category, subcategory});
  expect(classifyOffer('Karotten').subcategory).toBe('Vegetables');
  expect(classifyOffer('Petersilie').subcategory).toBe('Fresh Herbs');
  expect(classifyOffer('Champignons').subcategory).toBe('Mushrooms');
  expect(classifyOffer('Mystery Orange').category).toBe('Other');
  expect(classifyOffer('Raclette Classic', 'EMMI', 'Molkereiprodukte, Fette')).toMatchObject({category:'Dairy & Eggs', subcategory:'Cheese'});
});
