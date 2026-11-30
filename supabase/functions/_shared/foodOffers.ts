// Use specific product types before flavor words. Retailer sections are useful
// only when they describe one product family; campaign sections are ambiguous.
const otherMerchandise = /adventsgesteck|weihnachtsstern|\p{L}pflanz|pflanzensamen|topfpflanz|zimmerpflanz|amaryllis|orchidee|blumenstrauß|schnittblumen|blumentopf|kranz|kerze|pfanne|kochtopf|spielzeug/u;
const petProducts = /tiernahrung|tierfutter|katzenfutter|hundefutter|katzenstreu|(?:katzen|hunde)[ -]?(?:snack|menü|leckerli|nass|trocken|spielzeug)|whiskas|sheba|pedigree|frolic|purina|\bpet food\b/;
const household = /waschmittel|spülmittel|spülmasch|reiniger|reinigung|toilettenpapier|küchenrolle|zahnpasta|zahnbürste|cremeseife|duschgel|shampoo|windel|feuchttücher|kosmetik|\bdeo\b|bodylotion|handcreme|gesichtscreme|seife|taschentücher|müllbeutel|haushaltspapier/;

function legacyFoodGroup(title: string, brand = '', category = ''): string | null {
  // Retailers often append a flavor after a comma or "mit". It is not the product type.
  const product = title.normalize('NFKC').toLocaleLowerCase('de-DE').trim().split(/[,;]|\s+mit\s+|\s+geschmack\b/)[0];
  const source = category.normalize('NFKC').toLocaleLowerCase('de-DE').trim();
  const maker = brand.toLocaleLowerCase('de-DE');
  const mixedProducts = /,(?=.*\boder\b)(?=.*(?:sauce|soße|tomatenmark|fertiggericht))/i.test(title);
  if (otherMerchandise.test(product) && !petProducts.test(product)) return null;
  if (petProducts.test(`${product} ${maker}`) || /^(?:tiernahrung|tierbedarf|pet products)$/.test(source)) return 'Pet Products';
  if (household.test(product) || /^(?:haushalt & reinigung|drogerie|kosmetik|household supplies)$/.test(source)) return 'Household Supplies';

  // Storage categories from retailers are specific. Cold-store or campaign
  // sections are not, and must never turn a flavor into the product type.
  if (/tiefkühl|tiefgefroren|gefrostet|\btk\b|fischstäbchen|fish fingers|speiseeis|eiscreme|eis am stiel|ice cream|gelato|sorbet/.test(product) || /^(?:tiefkühlkost|tiefkühlprodukte|frozen food|ice cream & frozen food)$/.test(source)) return 'Ice Cream & Frozen Food';
  if (/^(?:molkereiprodukte & eier|molkereiprodukte, fette|dairy & eggs)$/.test(source)) return 'Dairy & Eggs';
  if (mixedProducts) return 'Other';
  // Recognizable product lines require both the product name and its maker.
  if (/^froop(?:\s|$)/.test(product) && /^müller$/.test(maker.trim())) return 'Dairy & Eggs';
  if (/^samt(?:\s|$)/.test(product) && /^schwartau$/.test(maker.trim())) return 'Pantry';
  if (/milchschnitte|toblerone|duplo|schokoriegel/.test(product)) return 'Sweets & Snacks';
  if (/flammkuchen|pizza|lasagne|fertiggericht|fertigmahlzeit|menüschale|ready meal/.test(product) && !/teig|boden|böden|sauce|soße|gewürz|stick/.test(product)) return 'Ready Meals';
  if (/joghurt|yoghurt|yogurt|quark|skyr|kefir|pudding|dessert|mousse|milch|käse|gouda|mozzarella|butter|sahne|frischkäse|camembert|cheddar|feta|parmesan|mascarpone|\beier\b|\beggs?\b|cream cheese|cheese|\bmilk\b/.test(product) && !/käsekuchen|cheesecake|leberkäse|eierlikör/.test(product)) return 'Dairy & Eggs';
  if (/kaffee|coffee|espresso|cappuccino|früchtetee|kräutertee|fruchttee|schwarztee|grüntee|heilkräutertee|\btee\b|\btea\b/.test(product) && !/eistee|iced tea|eiskaffee/.test(product)) return 'Coffee & Tea';
  if (/(?:^|[\s-])wasser(?:$|[\s,./-])|saft|juice|cola|limo|alkoholfrei|mineralwasser|getränk|smoothie|brause|energy drink|nektar|iced tea|eistee|eiskaffee/.test(product) && !/saft[- ]?bockwurst|weinessig|bierwurst|bierschinken/.test(product)) return 'Non-alcoholic Drinks';
  if (/schokolade|chocolate|praline|keks|gebäck|kuchen|chips|snack|cracker|popcorn|süßware|bonbon|gummibär|waffel|lebkuchen|marzipan|riegel|schnitte/.test(product)) return 'Sweets & Snacks';
  if (/sauce|soße|senf|pesto|ketchup|tomatenmark|passata|tomatenkonserve|aufstrich|marmelade|konfitüre|konserve|suppe|brühe|syrup|sirup/.test(product)) return 'Pantry';
  if (/lachs|fisch|garnelen|forelle|muschel|thunfisch|shrimp|salmon|seafood/.test(product)) return 'Fish & Seafood';
  if (/schwein|rippchen|rippen|sparerib|fleisch|steak|hack|filet|wurst|salami|schnitzel|braten|hähnchen|huhn|pute|speck|schinken|bacon|bockwurst|\bente\b|\bgans\b|chicken|pork|\bbeef\b|rind/.test(product)) return 'Meat & Poultry';
  if (/brot|brötchen|baguette|toast|croissant|bagel|semmel/.test(product)) return 'Bakery';
  if (/nudel|pasta|spaghetti|\breis\b|linsen|bohnen|erbsen|mehl|zucker|honig|müsli|flocken|nüsse|salz|pfeffer|gewürz|essig|\böl\b|tortilla|gnocchi|couscous|quinoa/.test(product)) return 'Pantry';
  // Match complete produce names, not fragments inside a different product.
  if (/(?:^|[\s,(/-])(?:erdbeeren?|äpfel|apfel|birnen?|bananen?|beeren|trauben|zitronen?|orangen?|mandarinen?|avocados?|gemüse|salat|kartoffeln?|tomaten?|gurken?|paprika|kohl|möhren?|karotten?|zwiebeln?|pilze?|mangos?|ananas|wassermelonen?|melonen?|spargel|rucola|brokkoli|zucchini|kürbis|spinat|radieschen|knoblauch|kiwis?|ingwer|auberginen?|sellerie|pflaumen?|himbeeren?|pfirsiche?|grapefruit|berries|strawberries|apples?|carrots?|onions?)(?=$|[\s,)./-])/u.test(product)) return 'Fruit & Vegetables';

  // These source labels refer to a single family. Broad labels such as
  // "Markenartikel", "Feinkost" and "Obst, Gemüse, Pflanzen" are not enough.
  if (/^(?:molkereiprodukte & eier|molkereiprodukte, fette|dairy & eggs)$/.test(source)) return 'Dairy & Eggs';
  if (/^(?:fleisch, geflügel, wurst|meat & poultry)$/.test(source)) return 'Meat & Poultry';
  if (/^(?:fisch|fish & seafood)$/.test(source)) return 'Fish & Seafood';
  if (/^(?:backwaren|bakery)$/.test(source)) return 'Bakery';
  if (/^(?:kaffee & tee|coffee & tea)$/.test(source)) return 'Coffee & Tea';
  if (/^(?:süßwaren & knabberartikel|sweets & snacks)$/.test(source)) return 'Sweets & Snacks';
  if (/^(?:grundnahrungsmittel|pantry)$/.test(source)) return 'Pantry';
  if (/^(?:non-alcoholic drinks|drinks)$/.test(source)) return 'Non-alcoholic Drinks';
  if (/^(?:ready meals)$/.test(source)) return 'Ready Meals';
  return 'Other';
}

export type Classification = { category: string | null; subcategory: string | null; confidence: 'high' | 'medium' | 'low'; reason: string };
type Rule = { category: string; subcategory: string | null; pattern: RegExp; reason: string; brand?: RegExp };
// Ordered product-type rules beat ingredients and flavors. Frozen storage is
// evaluated separately so a frozen pizza never becomes a chilled ready meal.
const productRules: Rule[] = [
  { category: 'Sweets & Snacks', subcategory: 'Cookies', pattern: /soft[ -]?cake|biscoff|\bkeks|cookies?|gebäck|biscuits?/, reason: 'cookie or biscuit product type' },
  { category: 'Sweets & Snacks', subcategory: 'Waffles', pattern: /knoppers|waffel|wafers?/, reason: 'wafer product type' },
  { category: 'Sweets & Snacks', subcategory: 'Chocolate', pattern: /b[ -]?ready|schokolade|chocolate|toblerone|praline/, reason: 'chocolate product type' },
  { category: 'Sweets & Snacks', subcategory: 'Chips', pattern: /chips|crisps/, reason: 'chips product type' },
  { category: 'Sweets & Snacks', subcategory: 'Candy', pattern: /bonbon|gummibär|candy|süßware/, reason: 'candy product type' },
  { category: 'Dairy & Eggs', subcategory: 'Yogurt', pattern: /joghurt|yogurt|yoghurt|(?:^|[\s-])lassi\b|^froop\b/, reason: 'yogurt or lassi product type' },
  { category: 'Dairy & Eggs', subcategory: 'Quark', pattern: /quark/, reason: 'quark product type' },
  { category: 'Dairy & Eggs', subcategory: 'Cheese', pattern: /käse|gouda|mozzarella|cheddar|emmental|parmesan|camembert|raclette|\bcheese\b/, reason: 'cheese product type' },
  { category: 'Dairy & Eggs', subcategory: 'Butter', pattern: /butter/, reason: 'butter product type' },
  { category: 'Dairy & Eggs', subcategory: 'Eggs', pattern: /\beier\b|\beggs?\b/, reason: 'egg product type' },
  { category: 'Dairy & Eggs', subcategory: 'Milk', pattern: /\bmilch\b|\bmilk\b|vollmilch|hafermilch/, reason: 'milk product type' },
  { category: 'Coffee & Tea', subcategory: 'Fruit Tea', pattern: /früchtetee|fruchttee|fruit tea/, reason: 'fruit tea product type' },
  { category: 'Coffee & Tea', subcategory: 'Black Tea', pattern: /schwarztee|black tea/, reason: 'black tea product type' },
  { category: 'Coffee & Tea', subcategory: 'Green Tea', pattern: /grüntee|green tea/, reason: 'green tea product type' },
  { category: 'Coffee & Tea', subcategory: 'Coffee', pattern: /kaffee|coffee|espresso/, reason: 'coffee product type' },
  { category: 'Non-alcoholic Drinks', subcategory: 'Juice', pattern: /saft|juice|nektar/, reason: 'juice product type' },
  { category: 'Non-alcoholic Drinks', subcategory: 'Soft Drinks', pattern: /cola|limonade|soft drink|brause/, reason: 'soft drink product type' },
  { category: 'Non-alcoholic Drinks', subcategory: 'Water', pattern: /mineralwasser|\bwasser\b|\bwater\b/, reason: 'water product type' },
  { category: 'Pantry', subcategory: 'Sauces', pattern: /sauce|soße|pesto|ketchup|senf/, reason: 'sauce product type' },
  { category: 'Pantry', subcategory: 'Antipasti', pattern: /oliven|olives/, reason: 'prepared olives' },
  { category: 'Pantry', subcategory: 'Canned Food', pattern: /konserve|canned/, reason: 'canned product type' },
  { category: 'Pantry', subcategory: 'Pasta', pattern: /pasta|nudeln|spaghetti|penne/, reason: 'pasta product type' },
  { category: 'Pantry', subcategory: 'Rice', pattern: /\breis\b|\brice\b/, reason: 'rice product type' },
  { category: 'Pantry', subcategory: 'Oil', pattern: /speiseöl|olivenöl|sonnenblumenöl|\boil\b/, reason: 'oil product type' },
  { category: 'Meat & Poultry', subcategory: 'Chicken', pattern: /hähnchen|huhn|chicken/, reason: 'chicken product type' },
  { category: 'Meat & Poultry', subcategory: 'Beef', pattern: /rind|\bbeef\b/, reason: 'beef product type' },
  { category: 'Meat & Poultry', subcategory: 'Pork', pattern: /schwein|\bpork\b|rippchen/, reason: 'pork product type' },
  { category: 'Meat & Poultry', subcategory: 'Cold Cuts', pattern: /aufschnitt|schinken|salami|cold cuts/, reason: 'cold cuts product type' },
  { category: 'Meat & Poultry', subcategory: 'Sausages', pattern: /wurst|sausages?/, reason: 'sausage product type' },
  { category: 'Bakery', subcategory: 'Croissants', pattern: /croissants?/, reason: 'croissant product type' },
  { category: 'Bakery', subcategory: 'Rolls', pattern: /brötchen|semmel|\brolls?\b/, reason: 'roll product type' },
  { category: 'Bakery', subcategory: 'Bread', pattern: /brot|\bbread\b/, reason: 'bread product type' },
];

export function classifyOffer(title: string, brand = '', source = ''): Classification {
  const product = title.normalize('NFKC').toLocaleLowerCase('de-DE').trim().split(/[,;]|\s+mit\s+|\s+geschmack\b/)[0];
  const legacy = legacyFoodGroup(title, brand, source);
  if (legacy === null) return { category: null, subcategory: null, confidence: 'high', reason: 'excluded non-offer merchandise' };
  if (legacy === 'Pet Products' || legacy === 'Household Supplies') return { category: legacy, subcategory: null, confidence: 'high', reason: 'product type or retailer department' };
  if (legacy === 'Ice Cream & Frozen Food') {
    const subcategory = /pizza|flammkuchen/.test(product) ? 'Pizza' : /eis|ice cream|gelato|sorbet/.test(product) ? 'Ice Cream' : /gemüse|vegetable/.test(product) ? 'Frozen Vegetables' : /fertiggericht|ready meal/.test(product) ? 'Ready Meals' : null;
    return { category: legacy, subcategory, confidence: 'high', reason: 'frozen product or retailer frozen department' };
  }
  if (legacy === 'Dairy & Eggs' && /pizza|pasta|auflauf/.test(product)) return { category: legacy, subcategory: null, confidence: 'medium', reason: 'retailer dairy department for ambiguous product' };
  if (legacy === 'Ready Meals') return { category: legacy, subcategory: null, confidence: 'high', reason: 'prepared meal product type' };
  // Branded names are accepted only with their matching maker.
  const matched = productRules.find(rule => rule.pattern.test(product) && (!rule.brand || rule.brand.test(brand)));
  if (matched && !(matched.subcategory === 'Yogurt' && /^froop\b/.test(product) && !/^müller$/i.test(brand.trim()))) return { category: matched.category, subcategory: matched.subcategory, confidence: 'high', reason: matched.reason };
  if (/^(?:frische?\s+|fresh\s+)?(?:petersilie|schnittlauch|basilikum|koriander|parsley|basil)(?:\s|$)/.test(product)) return { category: 'Fruit & Vegetables', subcategory: 'Fresh Herbs', confidence: 'high', reason: 'fresh herb product type' };
  if (/^(?:frische?\s+|fresh\s+)?(?:pilze?|champignons?|mushrooms?)(?:\s|$)/.test(product)) return { category: 'Fruit & Vegetables', subcategory: 'Mushrooms', confidence: 'high', reason: 'fresh mushroom product type' };
  if (legacy === 'Fruit & Vegetables' || /^fresh\s+(?:oranges?|lemons?|apples?|kiwis?)\b/.test(product)) {
    const fresh = /^(?:(?:frisch(?:e|er|es)?|fresh|span\.|ital\.|brasil\.|griech\.|brasilianische|mini)[ -]+)*(?:orangen?|oranges?|zitronen?|lemons?|äpfel|apples?|kiwis?|erdbeeren?|strawberries|bananen?|bananas?|tomaten?|tomatoes|gurken?|potatoes|kartoffeln?|karotten?|möhren?|zwiebeln?|paprika|brokkoli|zucchini|carrots?|onions?|mango|melonen?|wassermelonen?)(?:\s|$|,)/u.test(product);
    if (!fresh) return { category: 'Other', subcategory: null, confidence: 'low', reason: 'produce word may describe a flavor or ingredient' };
    return { category: 'Fruit & Vegetables', subcategory: /tomaten?|gurken?|potatoes|kartoffeln?|karotten?|möhren?|zwiebeln?|paprika|brokkoli|zucchini|carrots?|onions?/.test(product) ? 'Vegetables' : 'Fresh Fruit', confidence: 'high', reason: 'fresh produce name' };
  }
  return { category: legacy, subcategory: null, confidence: legacy === 'Other' ? 'low' : 'medium', reason: legacy === 'Other' ? 'insufficient product type information' : 'product or retailer department indicates category' };
}

export function foodGroup(title: string, brand = '', category = ''): string | null {
  return classifyOffer(title, brand, category).category;
}

// Exclude age-restricted products from offer browsing; ambiguous items stay hidden.
export function isRestrictedOffer(title: string, brand = ''): boolean {
  const text = `${title} ${brand}`.toLocaleLowerCase('de-DE');
  if (/alkoholfrei|alcohol[- ]free|ohne alkohol/.test(text) && !/tabak|zigarett|vape|nikotin/.test(text)) return false;
  const comparable = text.replace(/weinessig|weintraub\w*|bierwurst|bierschinken|schwein/g, '');
  return /(?:\b(?:bier|wein|sekt|vodka|wodka|gin|rum|whisky|whiskey|likör|champagner|prosecco|schnaps|spirituosen|tequila|cognac|grappa|cider|radler|pils|lager|tabak|zigaretten|zigarett|vape|nikotin|tobacco|cigarettes|alcohol|beer|wine)\b|(?:bier|wein|likör|whisky|wodka|tabak|zigaretten|nikotin|champagner|prosecco)(?:flasche|dose|fass|brand|schorle|punsch|fässchen|likör|mischgetränk|zigaretten)?)/iu.test(comparable);
}
