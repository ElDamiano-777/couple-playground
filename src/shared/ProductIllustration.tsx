import { recognizeIngredient } from './ingredientRecognition';

/* Shared, local illustrations. Unknown custom products use the neutral fallback. */
const productGroups: Record<string, string[]> = {
  salt: ['salt', 'salz'], blackPepper: ['black pepper', 'peppercorns', 'schwarzer pfeffer', 'pfeffer'], spinach: ['spinach', 'spinat'], lemon: ['lemon', 'lemons', 'zitrone', 'zitronen'], noodles: ['noodles', 'ramen noodles', 'udon noodles'], mushroom: ['mushroom', 'mushrooms', 'champignon', 'champignons'], broccoli: ['broccoli', 'brokkoli'],
  fish: ['fish', 'seafood', 'fisch', 'salmon', 'lachs'], meal: ['food', 'ready meal', 'ready meals'],
  carrot: ['carrot', 'carrots', 'karotte', 'karotten', 'mohren', 'mohre'], tomato: ['tomato', 'tomatoes', 'tomate', 'tomaten'], cucumber: ['cucumber', 'cucumbers', 'gurke', 'gurken'], potato: ['potato', 'potatoes', 'kartoffel', 'kartoffeln'], onion: ['onion', 'onions', 'zwiebel', 'zwiebeln'], pepper: ['pepper', 'peppers', 'bell pepper', 'bell peppers'], lettuce: ['salad', 'lettuce'],
  apple: ['apple', 'apples', 'apfel', 'aepfel'], banana: ['banana', 'bananas', 'banane', 'bananen'], orange: ['orange', 'oranges'], berries: ['berry', 'berries'], grapes: ['grape', 'grapes'], vegetables: ['vegetables', 'vegetable'], fruit: ['fruit'],
  milk: ['milk', 'milk carton', 'whole milk', 'skimmed milk', 'semi skimmed milk', 'oat milk', 'milch'], bread: ['bread', 'toast bread', 'toast', 'brot'], rolls: ['rolls', 'roll', 'brotchen', 'broetchen', 'semmel'], bagel: ['bagel', 'bagels'], croissant: ['croissant', 'croissants'], egg: ['egg', 'eggs', 'ei', 'eier'], cheese: ['cheese', 'sandwich cheese', 'kase'], gouda: ['gouda'], emmental: ['emmental', 'emmentaler'], mozzarella: ['mozzarella'], parmesan: ['parmesan', 'parmigiano'], creamCheese: ['cream cheese', 'cottage cheese', 'frischkase'], yogurt: ['yogurt', 'yoghurt'], butter: ['butter', 'spread'], cream: ['cream'],
  chicken: ['chicken', 'hahnchen', 'huhnerfleisch'], chickenSlices: ['chicken slices', 'chicken cold cuts', 'hahnchenbrust aufschnitt'], meat: ['meat', 'fleisch'], beef: ['beef', 'steak', 'rind', 'rindfleisch'], pork: ['pork', 'schwein', 'schweinefleisch'], turkey: ['turkey', 'pute', 'putenfleisch'], ham: ['ham', 'schinken'], salami: ['salami'], sausages: ['sausages', 'sausage', 'wurst', 'wurstchen', 'bratwurst'], rice: ['rice', 'reis'], pasta: ['pasta', 'nudeln'], spaghetti: ['spaghetti'], penne: ['penne'], fusilli: ['fusilli'], farfalle: ['farfalle'], macaroni: ['macaroni', 'makaroni'], flour: ['flour'], cereal: ['cereal'], beans: ['beans'], oil: ['oil'],
  ice: ['ice', 'ice cubes'], chips: ['potato chips', 'chips', 'crisps'], tortillaChips: ['tortilla chips'], nuts: ['nuts', 'peanuts'], popcorn: ['popcorn'], pretzels: ['pretzels', 'pretzel'], crackers: ['crackers', 'cracker'], nachos: ['nachos'], salsa: ['salsa'], guacamole: ['guacamole'], hummus: ['hummus'], cheeseDip: ['cheese dip'], cups: ['cups', 'cup'], plates: ['plates', 'plate'], napkins: ['napkins', 'napkin'], decorations: ['decorations', 'decoration'], sweets: ['sweets', 'candy', 'chocolate', 'cookies'], dips: ['dips', 'dip'], snacks: ['snacks', 'snack'], partySupplies: ['party supplies'], softDrinks: ['soft drinks', 'drinks'], sprite: ['sprite'], fanta: ['fanta'], energyDrink: ['energy drink'], icedTea: ['iced tea'], lemonade: ['lemonade'],
  coffee: ['coffee', 'ground coffee', 'coffee beans', 'coffee capsules', 'kaffee'], tea: ['tea', 'black tea', 'herbal tea', 'green tea'], water: ['water', 'wasser'], juice: ['juice', 'saft'], cola: ['coca cola', 'coke', 'cola'],
  litter: ['cat litter', 'cat litter bag', 'cat litter bags', 'kitty litter', 'kitty litter bag', 'cat sand', 'litter', 'katzenstreu'], dryFood: ['dry food', 'dry cat food', 'cat dry food', 'dry pet food', 'cat food', 'pet food'], wetFood: ['wet food', 'wet cat food', 'cat wet food', 'wet pet food'], treats: ['treats', 'pet treats', 'cat treats', 'cat treat'], toy: ['toys', 'toy', 'pet toy', 'pet toys'], grooming: ['grooming supplies', 'pet care products'],
  dishSoap: ['dish soap', 'dishwashing'], dishwasherTabs: ['dishwasher tabs'], rinse: ['rinse aid'], detergent: ['laundry', 'laundry detergent', 'color detergent', 'universal detergent'], softener: ['fabric softener'], cleaner: ['cleaners', 'all purpose cleaner', 'bathroom cleaner', 'glass cleaner', 'cleaning spray'], sponge: ['sponges', 'sponge'], trash: ['trash bags', 'trash bag'],
  toiletPaper: ['toilet paper'], paperTowels: ['paper towels'], soap: ['hand soap'], shampoo: ['shampoo'], conditioner: ['conditioner'], showerGel: ['shower gel', 'hair and body', 'hair body'], toothpaste: ['toothpaste', 'dental care', 'zahnpasta'], toothbrush: ['toothbrushes', 'toothbrush'], floss: ['dental floss'], deodorant: ['deodorant'], battery: ['batteries', 'aa batteries', 'aaa batteries'],
  diapers: ['diapers', 'diaper', 'windeln', 'windel'], wipes: ['wipes', 'baby wipes'], babyFood: ['baby food', 'fruit puree', 'vegetable puree', 'baby cereal'], clothes: ['clothes', 'baby clothes'], care: ['hygiene products', 'care products'],
};
const products = new Map(Object.entries(productGroups).flatMap(([kind, names]) => names.map(name => [name, kind] as const)));
const normalize = (name: string) => name.toLocaleLowerCase('en').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss').replace(/[’']/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
export function matchesProductSearch(name: string, query: string): boolean {
  const term = normalize(query);
  if (!term) return true;
  if (normalize(name).includes(term)) return true;
  const kind = productIllustrationKind(name);
  return kind !== 'unknown' && (productGroups[kind] ?? []).some(alias => normalize(alias).includes(term));
}
export function productIllustrationKind(name: string, id?: string): string {
  const value = normalize(id?.startsWith('catalog:') ? id.slice(8) : name);
  const direct = products.get(value);
  if (direct) return direct;
  const withoutSize = value.replace(/\s+\d+(?:\s+\d+)?\s*(?:kg|g|l|ml|oz|lb|pack|packs|pieces|pcs)$/, '').trim();
  const exact = products.get(withoutSize);
  if (exact) return exact;
  // Match whole phrases, longest first: e.g. chicken slices before chicken.
  const padded = ` ${withoutSize} `;
  const match = [...products.entries()].filter(([term]) => padded.includes(` ${term} `)).sort((a, b) => b[0].length - a[0].length)[0];
  return match?.[1] ?? 'unknown';
}

export function petFoodIllustrationName(name: string, typeOrNotes: string | null | undefined): string {
  if (productIllustrationKind(name) !== 'unknown') return name;
  const value = typeOrNotes ?? '';
  const type = value.match(/(?:^| · )Type:\s*([^·]+)/i)?.[1] ?? value;
  const normalizedType = normalize(type);
  if (normalizedType === 'dry' || normalizedType === 'dry food') return 'dry food';
  if (normalizedType === 'wet' || normalizedType === 'wet food') return 'wet food';
  if (normalizedType === 'treats') return 'treats';
  return name;
}

export function ProductIllustration({ name, id, ingredient = false }: { name: string; id?: string; ingredient?: boolean }) {
  const product = productIllustrationKind(name, id);
  const recognized = recognizeIngredient(name);
  const kind = ingredient ? recognized.visual : recognized.identity && (product === 'unknown' || recognized.match !== 'related') ? recognized.visual : product;
  let shape;
  switch (kind) {
    case 'gnocchi': shape = <><g fill="#e8cda2" stroke="#c8a77c"><ellipse cx="10" cy="11" rx="5" ry="4"/><ellipse cx="21" cy="10" rx="5" ry="4"/><ellipse cx="16" cy="21" rx="5" ry="4"/></g><path d="M7 10h6m-5 2h5m5-3h6m-6 2h6m-10 9h6m-6 2h6" stroke="#bf9c73"/></>; break;
    case 'ingredient': shape = <><circle cx="16" cy="16" r="11" fill="#d5c6cb"/><circle cx="16" cy="16" r="8" fill="#f3e8dc"/><path d="M11 18c1-3 3-4 5-2 2-3 5-1 5 2-2 3-8 4-10 0Z" fill="#a6c29d"/><path d="M13 13c1-2 3-3 5-2" fill="none" stroke="#d5ac8e" strokeWidth="2"/></>; break;
    case 'garlic': shape = <><path d="M15 5c1 3-2 4-5 5-5 3-5 11 0 15 3 3 10 3 13 0 5-4 5-12 0-15-3-1-5-3-5-5Z" fill="#eee3d1"/><path d="M16 8c-3 5-4 12 0 18m0-18c3 5 4 12 0 18" fill="none" stroke="#d5bdad"/></>; break;
    case 'ginger': shape = <><path d="M6 22c-2-3 1-7 5-6l1-5c1-4 5-3 6 0l1 3 5-3c4-1 5 3 2 5l-4 3 2 3c1 4-3 5-6 2l-3-2-4 3c-3 2-6 0-5-3Z" fill="#d5ad7f"/><path d="m10 19 3 1m5-4 3 1" stroke="#b58560" strokeWidth="1.5"/></>; break;
    case 'lime': shape = <><ellipse cx="16" cy="17" rx="11" ry="8" transform="rotate(-25 16 17)" fill="#a9c981"/><path d="M10 15c2-3 5-5 8-5" fill="none" stroke="#e1efc2" strokeWidth="2"/></>; break;
    case 'shrimp': shape = <><path d="M24 7C12 3 4 10 6 19c1 6 9 9 14 5l-3-4c-4 2-7 0-7-3 0-4 5-6 10-4Z" fill="#e9a895"/><path d="m20 7 6-2-2 6 4 2-6 2M8 13l4 2m-5 4 4 1m2 3 2-4" fill="none" stroke="#bd7f73" strokeWidth="1.4"/></>; break;
    case 'seafood': shape = <><path d="M5 22c1-9 5-14 11-14s10 5 11 14c-7 4-15 4-22 0Z" fill="#c7b5ca"/><path d="M16 10v12M10 12l3 10m9-10-3 10" stroke="#eee1dc" strokeWidth="1.5"/></>; break;
    case 'stock': shape = <><path d="M6 12h20l-2 14H8Z" fill="#cfb791"/><path d="M6 12h20M10 9h12" stroke="#f3e4c8" strokeWidth="2"/><path d="M12 19h8" stroke="#a38968" strokeWidth="2"/></>; break;
    case 'herb': shape = <><path d="M16 27V9m0 12c-8 0-9-5-9-7 5 0 8 2 9 7Zm0-4c1-5 4-7 9-7 0 4-2 7-9 7Z" fill="#90b993" stroke="#719977" strokeWidth="1.5"/></>; break;
    case 'spice': shape = <><path d="M10 8h12l2 19H8Z" fill="#d7bca9"/><path d="M10 5h12v4H10Z" fill="#b58e80"/><path d="M10 16h12v7H10Z" fill="#e6b28a"/><circle cx="16" cy="19" r="2" fill="#b57b63"/></>; break;
    case 'sauce': case 'tomatoSauce': shape = <><path d="M10 8h12l2 19H8Z" fill={kind === 'tomatoSauce' ? '#d68f80' : '#cda77f'}/><path d="M10 5h12v4H10Z" fill="#bca89c"/><path d="M10 15h12v7H10Z" fill="#f4e3d3"/><circle cx="16" cy="18.5" r="3" fill={kind === 'tomatoSauce' ? '#d68f80' : '#b5c597'}/></>; break;
    case 'coconutMilk': case 'coconut': shape = <><path d="M7 17c0 6 4 10 9 10s9-4 9-10Z" fill="#a98572"/><ellipse cx="16" cy="17" rx="9" ry="4" fill="#eee5d7"/><ellipse cx="16" cy="17" rx="6" ry="2" fill="#fff9ee"/></>; break;
    case 'greenBeans': shape = <><path d="M6 21C9 10 17 6 26 9M6 25c7-8 13-9 20-7" fill="none" stroke="#87b589" strokeWidth="4" strokeLinecap="round"/></>; break;
    case 'grain': case 'seeds': case 'sugar': case 'baking': shape = <><path d="M9 6h14l2 21H7Z" fill={kind === 'sugar' ? '#e5ddd6' : kind === 'baking' ? '#d9b7c0' : '#d8be90'}/><path d="M9 7h14M10 15h12v8H10Z" fill="#f7eee3"/><circle cx="16" cy="19" r="2" fill="#b99a72"/></>; break;
    case 'tofu': shape = <><path d="m4 10 13-6 11 5-13 6z" fill="#f2e5cf"/><path d="m4 10 11 5v12L4 22z" fill="#d6c6ab"/><path d="m15 15 13-6v12l-13 6z" fill="#e9d8bd"/></>; break;
    case 'salt': shape = <><path d="M11 5h10v4H11z" fill="#b6c0c2"/><path d="M10 9h12l2 18H8z" fill="#e9e9df"/><circle cx="13" cy="7" r=".8" fill="#555"/><circle cx="19" cy="7" r=".8" fill="#555"/></>; break;
    case 'blackPepper': shape = <><path d="M12 5h8l1 5-2 3 3 14H10l3-14-2-3z" fill="#805c4d"/><circle cx="16" cy="4" r="2" fill="#bb9b83"/><path d="M11 22h10" stroke="#ba9681" strokeWidth="2"/></>; break;
    case 'spinach': shape = <><path d="M16 27C8 23 5 17 7 11 9 5 14 4 17 8c3-4 8-2 9 3 2 7-3 13-10 16Z" fill="#79a77e"/><path d="M16 26V9m0 12-5-5m5 3 5-6" fill="none" stroke="#c5dfb6" strokeWidth="1.5"/></>; break;
    case 'lemon': shape = <><ellipse cx="16" cy="17" rx="11" ry="8" transform="rotate(-25 16 17)" fill="#edd778"/><path d="M11 14c2-3 5-4 8-4" fill="none" stroke="#fff2b3" strokeWidth="2"/></>; break;
    case 'mushroom': shape = <><path d="M13 18h6l2 9H11z" fill="#ead5bc"/><path d="M4 17C4 3 28 3 28 17c-5 3-19 3-24 0Z" fill="#b7866f"/></>; break;
    case 'broccoli': shape = <><path d="M13 15h6l2 13H11z" fill="#91b779"/><circle cx="11" cy="13" r="7" fill="#7ba881"/><circle cx="21" cy="13" r="7" fill="#8ebc8d"/><circle cx="16" cy="9" r="7" fill="#9cc59b"/></>; break;
    case 'noodles': shape = <><path d="M5 18h22c-1 7-5 10-11 10S6 25 5 18Z" fill="#a6c8c0"/><path d="M9 17c-2-3 3-4 1-7m5 7c-2-3 3-4 1-8m5 8c-2-3 3-4 1-7" fill="none" stroke="#e3bf84" strokeWidth="2"/></>; break;
    case 'fish': shape = <><path d="M4 16c5-8 14-10 21-3l5-4v14l-5-4C18 26 9 24 4 16Z" fill="#91c8ca"/><path d="M13 9l3-4 3 5m-6 13 3 4 3-5" fill="#77adaf"/><circle cx="10" cy="15" r="1.3" fill="#355d63"/></>; break;
    case 'meal': shape = <><circle cx="16" cy="17" r="12" fill="#d7c4df"/><circle cx="16" cy="17" r="9" fill="#f4e4d3"/><path d="M9 18c2-5 5-6 8-3 2-2 5-1 6 3-2 5-11 6-14 0Z" fill="#dea78b"/><path d="M13 12c0-2 1-3 2-4m4 5c0-2 1-3 2-4" fill="none" stroke="#8fb79c" strokeWidth="1.5"/></>; break;
    case 'ice': shape = <><path d="m4 17 9-4 7 4-9 5Z" fill="#c6e5ed"/><path d="m4 17 7 5v7l-7-5Zm7 5 9-5v7l-9 5Z" fill="#96c9d8"/><path d="m15 8 8-4 6 4-8 4Z" fill="#d6edf1"/><path d="m15 8 6 4v7l-6-4Zm6 4 8-4v7l-8 4Z" fill="#a9d6e0"/></>; break;
    case 'chips': case 'tortillaChips': case 'snacks': shape = <><path d="M9 5h14l-1 5 2 17H8l2-17Z" fill={kind === 'tortillaChips' ? '#d9a978' : '#f0b77e'}/><path d="M11 14h10v8H11Z" fill="#f9dfb3"/><path d={kind === 'tortillaChips' ? 'm13 20 3-5 3 5Z' : 'm13 17 2 2 3-3'} fill="none" stroke="#c78362" strokeWidth="1.5"/></>; break;
    case 'nuts': shape = <><ellipse cx="12" cy="18" rx="6" ry="9" fill="#d8ae7d" transform="rotate(-25 12 18)"/><ellipse cx="21" cy="18" rx="5" ry="8" fill="#e8c196" transform="rotate(20 21 18)"/><path d="M9 14c3 2 5 5 5 9m5-9c2 2 3 5 3 8" fill="none" stroke="#a98261"/></>; break;
    case 'popcorn': shape = <><path d="M8 12h16l-2 15H10Z" fill="#e28b8f"/><path d="M12 12v14m7-14v14" stroke="#f7e5d3" strokeWidth="3"/><circle cx="10" cy="10" r="4" fill="#f6e8c7"/><circle cx="17" cy="8" r="5" fill="#f6e8c7"/><circle cx="23" cy="11" r="4" fill="#f6e8c7"/></>; break;
    case 'pretzels': shape = <><path d="M16 11C8 2 3 11 7 18c2 4 7 1 9-3 2 4 7 7 9 3 4-7-1-16-9-7Z" fill="none" stroke="#d5a378" strokeWidth="4" strokeLinecap="round"/><path d="M8 14h1m13 0h1m-7 5h1" stroke="#f7ead6" strokeWidth="2"/></>; break;
    case 'crackers': shape = <><rect x="5" y="8" width="16" height="16" rx="2" fill="#e6c895"/><rect x="11" y="12" width="16" height="16" rx="2" fill="#f0d6a6"/><path d="M15 16h1m4 0h1m-6 5h1m4 0h1" stroke="#b99a70" strokeWidth="2"/></>; break;
    case 'nachos': shape = <><path d="m3 24 9-17 8 17Zm10 1 8-16 8 16Z" fill="#e9be7e"/><path d="m8 19 1-2m11 2 1-2" stroke="#bc8f59" strokeWidth="2"/></>; break;
    case 'salsa': case 'guacamole': case 'hummus': case 'cheeseDip': case 'dips': shape = <><path d="M4 17h24c-1 7-5 10-12 10S5 24 4 17Z" fill="#cab1d7"/><ellipse cx="16" cy="17" rx="12" ry="3" fill={kind === 'salsa' ? '#db9287' : kind === 'guacamole' ? '#a6c797' : kind === 'cheeseDip' ? '#ecca80' : '#e9d0a2'}/><path d="M13 15c2-2 5-2 7 0" fill="none" stroke="#89ae84" strokeWidth="2"/></>; break;
    case 'cups': case 'partySupplies': shape = <><path d="m9 6 5 2-2 17H7ZM18 8l6-2 2 19h-6Z" fill="#e3a1b9"/><path d="M6 10h9m2 1h9" stroke="#f7dfc9" strokeWidth="2"/></>; break;
    case 'plates': shape = <><circle cx="16" cy="17" r="11" fill="#d2c3dc"/><circle cx="16" cy="17" r="7" fill="#f1e6e9"/><circle cx="16" cy="17" r="5" fill="none" stroke="#c4aabe"/></>; break;
    case 'napkins': shape = <><path d="M5 9h19v17H5Z" fill="#e5c2d1"/><path d="M9 5h18v16H9Z" fill="#f2e0e4"/><path d="m11 8 12 10" stroke="#d5b1c2"/></>; break;
    case 'decorations': shape = <><path d="M3 8q13 9 26 0" fill="none" stroke="#dfb8c3" strokeWidth="1.5"/><path d="m6 9 3 7 3-5m3 1 3 7 3-8m2 0 3 5 2-7" fill="#dba3bc"/></>; break;
    case 'sweets': shape = <><path d="m5 12 5 2v5l-5 2-3-4Zm22 0-5 2v5l5 2 3-4Z" fill="#e8aac2"/><rect x="9" y="11" width="14" height="12" rx="5" fill="#c2a6dc"/><path d="m12 20 7-7" stroke="#f7e7ed" strokeWidth="2"/></>; break;
    case 'sprite': case 'fanta': case 'energyDrink': case 'icedTea': case 'lemonade': case 'softDrinks': shape = <><path d="M12 4h8v4l3 4v15H9V12l3-4Z" fill={kind === 'sprite' ? '#8fc5a7' : kind === 'fanta' ? '#efb17e' : kind === 'energyDrink' ? '#aaafd1' : kind === 'icedTea' ? '#d5b295' : '#e6d38e'}/><path d="M10 15h12v7H10Z" fill="#f5eae0"/><path d="M13 4h6" stroke="#f8eee9" strokeWidth="3"/></>; break;
    case 'spaghetti': shape = <><path d="M7 26 11 5m1 21L15 4m2 22L19 5m2 21L23 5m-19 21h22" fill="none" stroke="#eacb8e" strokeWidth="2" strokeLinecap="round"/><path d="M6 20h19" stroke="#d7a967" strokeWidth="2"/></>; break;
    case 'penne': shape = <><g fill="#e8c88a" stroke="#cba96b" strokeWidth="1"><path d="m3 19 7-8 4 4-7 8-4 1Z"/><path d="m11 25 7-9 4 4-7 9-4 1Z"/><path d="m15 11 7-8 4 4-7 8-4 1Z"/></g><path d="m4 19 4 3m4 3 4 3m0-17 4 3" stroke="#a98754"/></>; break;
    case 'fusilli': shape = <><path d="M7 7c5-3 6 2 1 4s-4 5 1 3 6 2 1 4-4 5 1 3m7-14c5-3 6 2 1 4s-4 5 1 3 6 2 1 4-4 5 1 3" fill="none" stroke="#e9c689" strokeWidth="3" strokeLinecap="round"/></>; break;
    case 'farfalle': shape = <><path d="m4 8 9 5 3-2 3 2 9-5-2 9 2 8-9-5-3 2-3-2-9 5 2-8Z" fill="#edce94"/><path d="M14 13v7m4-7v7" stroke="#cfa96b" strokeWidth="2"/></>; break;
    case 'macaroni': shape = <><path d="M7 24V14c0-7 10-8 12-2M7 24h5V14c0-3 3-3 3 0" fill="none" stroke="#e8c689" strokeWidth="4" strokeLinecap="round"/><path d="M18 26v-6c0-5 7-5 7 0v6" fill="none" stroke="#e8c689" strokeWidth="4"/></>; break;
    case 'sausages': shape = <><path d="M5 21C9 11 17 8 26 9M6 26c4-9 12-12 21-11" fill="none" stroke="#ca8580" strokeWidth="6" strokeLinecap="round"/><path d="m8 19 2 2m1-6 2 3m-2 6 2 2m1-6 2 3" stroke="#f1c5ae" strokeWidth="1.5"/></>; break;
    case 'beef': shape = <><path d="M4 14c2-6 8-9 16-8 6 1 9 5 7 10-2 6-7 10-14 10S2 21 4 14Z" fill="#aa6567"/><path d="M9 14c2-3 6-5 10-3 4 1 3 5 0 6-2 1-5 0-6 3" fill="none" stroke="#efc1ad" strokeWidth="2"/></>; break;
    case 'pork': shape = <><path d="M5 11c4-5 13-6 19-2l3 5-3 8c-7 4-14 4-19-1Z" fill="#e7a6a1"/><path d="M8 11c5-3 12-3 16 0M8 20c5 3 10 3 15 0" fill="none" stroke="#f6d8c6" strokeWidth="2"/></>; break;
    case 'turkey': shape = <><path d="M5 16c0-6 5-10 10-10 6 0 10 5 8 10-2 4-5 5-9 6l-4 4-4-3 4-4c-3 0-5-1-5-3Z" fill="#b97972"/><path d="m7 22-3 3m2-1-2-2m2 2-1 3" stroke="#f6e8d7" strokeWidth="2"/></>; break;
    case 'ham': shape = <><path d="M5 12c2-5 8-6 13-3l7 5-3 9H8c-4-2-5-7-3-11Z" fill="#ebadac"/><path d="M7 14c3-4 8-3 12 0l4 3-2 6H9c-4-2-4-6-2-9Z" fill="#f6c8bd"/><path d="M9 18c3-2 7-1 9 1" stroke="#d28d8f" fill="none"/></>; break;
    case 'salami': shape = <><circle cx="11" cy="18" r="8" fill="#b76e6e"/><circle cx="20" cy="15" r="8" fill="#c37a76"/><g fill="#f4d4bd"><circle cx="18" cy="12" r="1.4"/><circle cx="22" cy="16" r="1.3"/><circle cx="19" cy="19" r="1"/><circle cx="8" cy="17" r="1.2"/><circle cx="12" cy="21" r="1"/></g></>; break;
    case 'chickenSlices': shape = <><path d="M5 17c1-6 5-9 11-9s10 3 11 9l-3 7H8Z" fill="#e9b5a5"/><path d="M7 20c3-4 6-5 9-5s7 1 9 5l-1 4H8Z" fill="#f4d4bd"/><path d="M10 20c4-2 8-2 12 0" fill="none" stroke="#cb9d8a"/></>; break;
    case 'gouda': shape = <><ellipse cx="16" cy="17" rx="11" ry="8" fill="#d99c64"/><path d="M6 17c2-5 18-5 20 0v4c-3 5-17 5-20 0Z" fill="#efcc80"/><path d="M6 17c2-5 18-5 20 0" fill="none" stroke="#b97b59" strokeWidth="2"/></>; break;
    case 'emmental': shape = <><path d="M4 16 26 7v18H4Z" fill="#efcc79"/><circle cx="13" cy="18" r="2.4" fill="#cda156"/><circle cx="21" cy="14" r="2" fill="#cda156"/><circle cx="21" cy="21" r="1.2" fill="#cda156"/></>; break;
    case 'mozzarella': shape = <><ellipse cx="16" cy="23" rx="12" ry="4" fill="#a8c4bd"/><circle cx="16" cy="15" r="9" fill="#f6eee1"/><path d="M11 13c2-3 5-4 8-2" fill="none" stroke="#d4c7b6" strokeWidth="1.5"/><path d="M23 21c2-4 4-3 4-3-1 3-2 4-4 3" fill="#8ab58f"/></>; break;
    case 'parmesan': shape = <><path d="M4 20 23 6l5 5-3 14H5Z" fill="#ddbd7f"/><path d="m4 20 21 5 3-4-20-4Z" fill="#c99e60"/><path d="m13 17 2-1m5-2 2-1" stroke="#f4dfb1" strokeWidth="2"/></>; break;
    case 'cola': shape = <><path d="M13 3h6v4l3 5v14c0 2-2 3-6 3s-6-1-6-3V12l3-5Z" fill="#795658"/><path d="M10 14h12v8H10Z" fill="#d6857c"/><path d="M12 18h8" stroke="#f8e9dd" strokeWidth="2"/><path d="M13 3h6v3h-6Z" fill="#d8a3a0"/></>; break;
    case 'rolls': shape = <><ellipse cx="16" cy="18" rx="11" ry="8" fill="#deb080"/><path d="M8 16c2-4 4-5 7-5m3 0c3 0 5 2 6 5" fill="none" stroke="#f5dbac" strokeWidth="2" strokeLinecap="round"/></>; break;
    case 'coffee': shape = <><path d="M9 6h14l1 4v17H8V10Z" fill="#c3a19a"/><path d="M10 6h12l-1-3H11Z" fill="#e5cabc"/><rect x="10" y="13" width="12" height="10" rx="2" fill="#efe2d3"/><path d="M16 14c-4 2-4 6 0 7 4-2 4-6 0-7Zm0 1c-2 2 1 3-1 5" fill="#816c68" stroke="#e5cabc" strokeWidth=".7"/></>; break;
    case 'carrot': shape = <><path d="M10 11c3-2 9-2 12 0L16 28c-1 1-2 0-3-2Z" fill="#ef9c62"/><path d="m16 11-3-7m3 7 3-8m-3 8 7-5" stroke="#8fbd92" strokeWidth="2"/><path d="m12 16 4 1m-3 3 3 1" stroke="#d17e50"/></>; break;
    case 'tomato': shape = <><circle cx="16" cy="18" r="10" fill="#e88c80"/><path d="m16 8-4-3 1 5-4 1 5 1 2-3 2 3 5-1-4-1 1-5Z" fill="#8db88d"/></>; break;
    case 'cucumber': shape = <><path d="M8 23c-3-3 0-10 7-15 5-3 8-3 10 0 3 4-1 11-7 15-4 3-8 3-10 0Z" fill="#83b58a"/><path d="m13 13 1 1m3-4 1 1m1 5 1 1m-7 2 1 1" stroke="#d4e8bd" strokeWidth="2" strokeLinecap="round"/></>; break;
    case 'potato': shape = <><path d="M6 14c1-6 7-9 13-8 7 1 9 6 7 12-1 5-5 8-11 8-7 0-11-5-9-12Z" fill="#d5ad82"/><circle cx="12" cy="12" r="1" fill="#a5795e"/><circle cx="20" cy="17" r="1" fill="#a5795e"/><circle cx="13" cy="21" r="1" fill="#a5795e"/></>; break;
    case 'onion': shape = <><path d="M16 7c-1-3 1-5 3-5-1 2-1 3-1 5 7 3 10 7 9 12-1 5-5 8-11 8S6 24 5 19c-1-5 3-9 11-12Z" fill="#d2aec0"/><path d="M16 9c-4 5-5 11-1 16m3-16c4 5 5 11 1 16" stroke="#b88aa5" fill="none"/></>; break;
    case 'pepper': shape = <><path d="M16 10c-3-3-8-3-10 1-2 4-1 13 3 15 2 1 5 0 7-1 2 1 5 2 7 1 4-2 5-11 3-15-2-4-7-4-10-1Z" fill="#eca36e"/><path d="M16 10V6c0-2 2-3 4-3" fill="none" stroke="#7da67e" strokeWidth="2"/></>; break;
    case 'lettuce': shape = <><path d="M16 26C8 27 4 21 6 16c-3-4 0-9 5-8 2-5 8-4 10 0 5-1 8 4 5 8 2 5-2 11-10 10Z" fill="#acd2a0"/><path d="M16 25V12m0 9-6-5m6 4 6-5" stroke="#749f79" strokeWidth="1.5" fill="none"/></>; break;
    case 'apple': shape = <><path d="M16 11C13 7 6 8 6 15c0 5 4 11 7 11 1 0 2-.6 3-.6s2 .6 3 .6c3 0 7-6 7-11 0-7-7-8-10-4Z" fill="#e99491"/><path d="M16 10c0-4 3-6 7-5-1 4-4 5-7 5Z" fill="#8db889"/><path d="M16 10V6" stroke="#a87d62" strokeWidth="2"/></>; break;
    case 'banana': shape = <><path d="M5 10c2 10 12 14 21 6-2 8-11 13-18 8-4-3-5-8-3-14Z" fill="#efd37d"/><path d="m5 10 2-3m19 9 2-2" stroke="#a98c5a" strokeWidth="2"/></>; break;
    case 'orange': shape = <><circle cx="16" cy="17" r="10" fill="#efa96d"/><circle cx="12" cy="14" r=".7" fill="#d88750"/><circle cx="19" cy="19" r=".7" fill="#d88750"/><path d="M16 7c1-3 4-4 7-3-1 3-4 5-7 4" fill="#8cb58c"/></>; break;
    case 'berries': shape = <><circle cx="11" cy="19" r="6" fill="#a490c2"/><circle cx="20" cy="19" r="6" fill="#8c85ba"/><circle cx="16" cy="12" r="6" fill="#c288a4"/><path d="m14 7 2 2 2-2m-8 8 1 2 2-1m6-1 1 2 2-1" stroke="#d8d3e8" fill="none"/></>; break;
    case 'grapes': shape = <><path d="M16 7c1-3 4-4 7-3-1 3-3 4-7 4" fill="#95bd8d"/><g fill="#aa95c9"><circle cx="11" cy="12" r="4"/><circle cx="19" cy="12" r="4"/><circle cx="8" cy="19" r="4"/><circle cx="16" cy="19" r="4"/><circle cx="23" cy="19" r="4"/><circle cx="12" cy="25" r="4"/><circle cx="20" cy="25" r="4"/></g></>; break;
    case 'vegetables': case 'fruit': shape = <><circle cx="12" cy="19" r="7" fill="#e6a394"/><circle cx="21" cy="19" r="7" fill="#dcb779"/><path d="m10 12 2-5 3 4m4 1 4-5" stroke="#87b28b" strokeWidth="2" fill="none"/></>; break;
    case 'egg': shape = <><path d="M16 4c-4 0-8 8-8 13a8 8 0 0 0 16 0c0-5-4-13-8-13Z" fill="#f4e7d0"/><path d="M12 19c.3 2 1.6 3 3 3" stroke="#d6ba91" fill="none"/></>; break;
    case 'milk': case 'cream': shape = <><path d="M9 8l4-5h9l-4 5 4 3v16H7V11Z" fill="#f4e9df"/><path d="M18 8v19h6V11Z" fill="#aac4d9"/><path d="M10 15h7v6h-7Z" fill="#a7d3bf"/></>; break;
    case 'bread': case 'croissant': case 'bagel': shape = kind === 'bagel' ? <><circle cx="16" cy="16" r="11" fill="#deb07b"/><circle cx="16" cy="16" r="4" fill="#776655"/></> : kind === 'croissant' ? <path d="M5 10c1 8 7 14 11 14s10-6 11-14c-3 4-6 5-11 5s-8-1-11-5Z" fill="#e5b67d"/> : <><path d="M7 14C2 7 8 4 12 6c2-4 9-3 10 1 6-1 7 7 3 9v9H7Z" fill="#dfad76"/><path d="M9 17h14v7H9Z" fill="#f5d2a0"/><path d="M12 10l2 3m4-4 2 3" stroke="#a8714d"/></>; break;
    case 'cheese': shape = <><path d="M4 16 26 7v18H4Z" fill="#efcc79"/><circle cx="13" cy="18" r="2" fill="#d9aa54"/><circle cx="21" cy="14" r="1.5" fill="#d9aa54"/></>; break;
    case 'chicken': shape = <><path d="M8 18c-1-7 5-12 12-10 5 1 6 6 3 9-3 4-7 2-9 5l-2 2-4-3 2-2Z" fill="#e3a093"/><path d="m9 21-3 3m1-1-2-1m1 2-1 2" stroke="#f2e6d7" strokeWidth="2"/></>; break;
    case 'meat': shape = <><path d="M5 15c1-7 8-10 15-8 7 2 9 8 5 13-4 6-12 7-17 3-3-2-4-5-3-8Z" fill="#c78380"/><path d="M10 15c2-3 7-4 10-2 3 2 1 5-2 5" fill="none" stroke="#f2c9b7" strokeWidth="2"/></>; break;
    case 'litter': shape = <><path d="M7 5h18l-1 5 2 17H6L8 10Z" fill="#a6c5c1"/><path d="M10 16v-4l3 2 3-1 3 1 3-2v4c0 4-3 6-6 6s-6-2-6-6Z" fill="#f4e9dd"/><circle cx="13" cy="17" r=".8" fill="#617d77"/><circle cx="19" cy="17" r=".8" fill="#617d77"/><path d="M11 24h1m3 0h1m3 0h1" stroke="#607d76" strokeWidth="2"/></>; break;
    case 'dryFood': case 'wetFood': shape = <><path d="M8 5h16l-1 5 2 17H7l2-17Z" fill={kind === 'wetFood' ? '#b6b5d5' : '#c6aece'}/><circle cx="16" cy="19" r="2.3" fill="#f7e8da"/><circle cx="12" cy="16" r="1.4" fill="#f7e8da"/><circle cx="20" cy="16" r="1.4" fill="#f7e8da"/><circle cx="16" cy="14" r="1.4" fill="#f7e8da"/></>; break;
    case 'treats': shape = <><path d="M5 16c4-6 10-7 15-4l5-3v14l-5-3c-5 3-11 2-15-4Z" fill="#e8bd91"/><circle cx="10" cy="15" r="1" fill="#927465"/><path d="M14 14v4m3-5v6" stroke="#c89772"/></>; break;
    case 'tea': shape = <><path d="M7 10h16v9c0 4-3 7-8 7s-8-3-8-7Z" fill="#a9c7ab"/><path d="M23 12h2a3 3 0 0 1 0 6h-2M12 7c-2-2 2-2 0-4m6 4c-2-2 2-2 0-4" stroke="#e9d8ce" strokeWidth="1.5" fill="none"/></>; break;
    case 'cleaner': case 'dishSoap': case 'rinse': shape = <><path d="M12 7h9v4h-3l-1 2h5l2 4v10H8V17l4-4Z" fill="#a9c9db"/><path d="M14 5h8l3 3h-6" fill="none" stroke="#eee7e1" strokeWidth="2"/><path d="M11 20h10v4H11Z" fill="#f7f1e9"/></>; break;
    case 'toothpaste': shape = <><path d="M8 7h13l-2 17H10Z" fill="#f1ece7"/><path d="M10 14h10v5H10Z" fill="#aacdc8"/><path d="M11 5h7v2h-7Z" fill="#d0c4bc"/></>; break;
    case 'toothbrush': shape = <><path d="M9 5h5v9l11 10-3 3L11 16H9Z" fill="#a9cbd1"/><path d="M9 5h6v7H9Z" fill="#f2e9e2"/><path d="M10 6v5m2-5v5m2-5v5" stroke="#a7bfc6"/></>; break;
    case 'floss': shape = <><rect x="8" y="6" width="16" height="21" rx="5" fill="#d8c9d8"/><path d="M10 10h12m-7 5c4-3 7 2 3 5-2 2-5 1-5 4" fill="none" stroke="#f6f0eb" strokeWidth="2"/></>; break;
    case 'toy': shape = <><circle cx="16" cy="16" r="10" fill="#e5b89e"/><path d="M7 14c5 0 9 5 10 11m-4-18c1 5 6 9 12 9" stroke="#f7e8d8" strokeWidth="2" fill="none"/></>; break;
    case 'diapers': shape = <><path d="M5 8h22l-3 17H8Z" fill="#f3e6e1"/><path d="M5 11c5 1 6 4 6 7h10c0-3 1-6 6-7" fill="none" stroke="#d3aebc" strokeWidth="2"/><path d="M12 21h8" stroke="#d3aebc"/></>; break;
    case 'wipes': shape = <><rect x="5" y="10" width="22" height="14" rx="4" fill="#bacdd9"/><path d="M11 10c2-5 5-5 6-1 2-4 4-3 5 1" fill="#f5f0ea"/><path d="M8 19h16" stroke="#f5f0ea" strokeWidth="2"/></>; break;
    case 'toiletPaper': case 'paperTowels': shape = <><rect x="7" y="7" width="18" height="19" rx="5" fill="#eee7dd"/><ellipse cx="16" cy="8" rx="9" ry="4" fill="#faf6ee"/><ellipse cx="16" cy="8" rx="3" ry="1.5" fill="#c3b4a6"/><path d="M7 20c3 2 7 2 10 0v6" fill="none" stroke="#d2c8bb"/></>; break;
    case 'clothes': shape = <><path d="m10 5 6 2 6-2 5 5-4 4-2-2v14H11V12l-2 2-4-4Z" fill="#e7c1c6"/><path d="M13 6c0 3 6 3 6 0" fill="none" stroke="#f8ece5"/></>; break;
    case 'battery': shape = <><rect x="7" y="8" width="7" height="18" rx="2" fill="#d6bb8c"/><rect x="18" y="8" width="7" height="18" rx="2" fill="#b2c4d7"/><path d="M9 5h3v3H9zm11 0h3v3h-3z" fill="#f1e7d9"/></>; break;
    case 'yogurt': case 'creamCheese': shape = <><path d="M8 9h16l-2 17H10Z" fill="#e4bdcf"/><path d="M7 7h18v3H7Z" fill="#f5eee7"/><path d="M12 15h8v6h-8Z" fill="#f7f0e6"/><circle cx="16" cy="18" r="2" fill="#b592ac"/></>; break;
    case 'butter': shape = <><rect x="5" y="12" width="22" height="13" rx="3" fill="#e8cd86"/><path d="M7 11h18l-3-4H10Z" fill="#f3e2ad"/><path d="M10 17h12" stroke="#c7a866" strokeWidth="2"/></>; break;
    case 'rice': case 'flour': shape = <><path d="M8 5h16l-1 5 2 17H7l2-17Z" fill={kind === 'rice' ? '#d8c7a1' : '#d5c4b4'}/><rect x="10" y="13" width="12" height="9" rx="2" fill="#f5ede0"/><path d="m13 17 2-2m2 4 2-2m-6 3 2-2" stroke="#b49e7d"/></>; break;
    case 'pasta': shape = <><path d="M5 17h22c-1 7-5 10-11 10S6 24 5 17Z" fill="#c5b5cf"/><path d="M10 15c-2-4 4-5 3-9m3 9c-2-4 4-5 3-9m3 9c-2-4 3-4 2-7" fill="none" stroke="#e9c788" strokeWidth="2" strokeLinecap="round"/></>; break;
    case 'cereal': shape = <><path d="M8 5h16v22H8Z" fill="#dfb98f"/><rect x="10" y="11" width="12" height="11" rx="2" fill="#f5e7d5"/><path d="M12 16h8c-1 4-7 4-8 0Z" fill="#b88c74"/></>; break;
    case 'beans': shape = <><rect x="8" y="7" width="16" height="20" rx="3" fill="#b5c3b8"/><path d="M8 10h16m-16 14h16" stroke="#e4e1d8" strokeWidth="2"/><path d="M13 15c-3 0-3 5 0 5 3 0 3-5 0-5Zm6 0c-3 0-3 5 0 5 3 0 3-5 0-5Z" fill="#c48f7f"/></>; break;
    case 'oil': case 'water': case 'juice': shape = <><path d="M12 4h8v4l3 4v15H9V12l3-4Z" fill={kind === 'water' ? '#a8cbdc' : kind === 'juice' ? '#e8b08a' : '#d9c483'}/><path d="M11 15h10v7H11Z" fill="#f7efe4"/><path d="M13 3h6v3h-6Z" fill="#e9e4db"/></>; break;
    case 'dishwasherTabs': shape = <><rect x="5" y="9" width="22" height="16" rx="4" fill="#b7cbd8"/><rect x="8" y="12" width="7" height="9" rx="2" fill="#f3eee6"/><rect x="17" y="12" width="7" height="9" rx="2" fill="#e7d0b8"/></>; break;
    case 'detergent': case 'softener': shape = <><path d="M12 5h8v3l4 3v16H7V12l5-4Z" fill={kind === 'detergent' ? '#a9bad9' : '#c6b4d5'}/><path d="M19 10h3v5h-3Z" fill="#f2eae4"/><rect x="10" y="17" width="10" height="6" rx="2" fill="#f5eee7"/></>; break;
    case 'sponge': shape = <><rect x="5" y="10" width="22" height="14" rx="3" fill="#e9d594"/><path d="M5 13h22" stroke="#8eb693" strokeWidth="4"/><circle cx="11" cy="18" r="1" fill="#c5ae70"/><circle cx="20" cy="20" r="1" fill="#c5ae70"/></>; break;
    case 'trash': shape = <><path d="M11 5h10l-1 4c5 3 7 8 5 17H7C5 17 7 12 12 9Z" fill="#aeb8b7"/><path d="M11 8h10m-4-2v4" stroke="#e1e5dc" strokeWidth="2"/></>; break;
    case 'soap': shape = <><rect x="5" y="13" width="22" height="12" rx="5" fill="#dfc2cd"/><path d="M9 16h14" stroke="#f4e7ed" strokeWidth="2"/><circle cx="21" cy="8" r="3" fill="#c3d7d7"/></>; break;
    case 'shampoo': case 'conditioner': case 'showerGel': case 'deodorant': shape = <><path d="M10 8h12l2 3v16H8V11Z" fill={kind === 'shampoo' ? '#b9c3d8' : kind === 'conditioner' ? '#d8b6cc' : kind === 'showerGel' ? '#b7d4c7' : '#d3c0ca'}/><path d="M12 4h8v4h-8Z" fill="#e9e0db"/><path d="M10 15h12v7H10Z" fill="#f4eae5"/></>; break;
    case 'babyFood': shape = <><rect x="8" y="9" width="16" height="17" rx="4" fill="#e8c59f"/><path d="M8 7h16v4H8Z" fill="#e7e2d6"/><circle cx="16" cy="18" r="4" fill="#f5e6d5"/><path d="M15 17c1-2 3-2 3-2" stroke="#91b28c" fill="none"/></>; break;
    case 'grooming': shape = <><rect x="8" y="7" width="16" height="13" rx="5" fill="#c4a3bb"/><path d="M16 20v7M10 10v7m4-7v7m4-7v7m4-7v7" stroke="#f1e4e9" strokeWidth="2"/></>; break;
    case 'care': shape = <><rect x="6" y="10" width="20" height="15" rx="3" fill="#bdd1cb"/><path d="M12 10V7h8v3m-4 3v8m-4-4h8" stroke="#f7eee7" strokeWidth="2" fill="none"/></>; break;
    case 'unknown': shape = <><path d="M7 10h18l2 16H5Z" fill="#b6a8c1"/><path d="M11 10V8a5 5 0 0 1 10 0v2" stroke="#eee7f1" strokeWidth="2" fill="none"/></>; break;
    default: {
      const color: Record<string, string> = { yogurt: '#d7b4c9', butter: '#e6cf90', rice: '#e2d2af', pasta: '#e9bf82', flour: '#d9c9bb', cereal: '#dcb58c', beans: '#cfa69a', oil: '#d5c47e', water: '#a8cbdc', juice: '#e8b08a', dishwasherTabs: '#a8bcd6', detergent: '#a9bad9', softener: '#c6b4d5', sponge: '#e9d594', trash: '#9fa8a9', soap: '#ddc2ca', shampoo: '#b9c3d8', conditioner: '#d8b6cc', showerGel: '#b7d4c7', deodorant: '#d3c0ca', babyFood: '#e7c6a3', care: '#b7ccd2', grooming: '#aac8bc' };
      shape = <><rect x="8" y="7" width="16" height="20" rx="3" fill={color[kind] ?? '#b6c9c1'}/><path d="M12 4h8v3h-8Z" fill="#eee4d9"/><rect x="10" y="13" width="12" height="9" rx="2" fill="#f8f3ec" opacity=".9"/><text x="16" y="20" textAnchor="middle" fontSize="5" fontWeight="700" fill="#665664">{name.slice(0, 2).toUpperCase()}</text></>;
    }
  }
  return <svg className="product-illustration" data-illustration={kind} viewBox="0 0 32 32" aria-hidden="true" focusable="false">{shape}</svg>;
}
