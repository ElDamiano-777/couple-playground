// Retailer categories are often broad campaign names. Classify the product first,
// using the source category only where it makes the product more specific.
const nonFood = /tiernahrung|tierfutter|katzenfutter|hundefutter|katzenstreu|(?:katzen|hunde)[ -]?(?:snack|menü|leckerli|nass|trocken)|whiskas|felix|sheba|pedigree|frolic|purina|adventsgesteck|weihnachtsstern|\p{L}pflanz|pflanzensamen|topfpflanz|zimmerpflanz|amaryllis|orchidee|blumenstrauß|schnittblumen|blumentopf|kranz|kerze|duft|waschmittel|spülmittel|spülmasch|reiniger|reinigung|toilettenpapier|küchenrolle|zahnpasta|zahnbürste|cremeseife|duschgel|shampoo|windel|feuchttücher|kosmetik|deo\b|bodylotion|handcreme|gesichtscreme|pfanne|kochtopf|spielzeug|futter/u;

export function foodGroup(title: string, brand = '', category = ''): string | null {
  const product = title.toLocaleLowerCase('de-DE');
  const source = category.toLocaleLowerCase('de-DE').trim();
  if (nonFood.test(`${product} ${brand.toLocaleLowerCase('de-DE')}`) || /^(?:tiernahrung|drogerie|haushalt|kosmetik)(?:$|\s|,)/.test(source)) return null;
  // The preparation/storage state takes precedence over ingredient names.
  if (/tiefkühl|tiefgefroren|gefrostet|\btk\b/.test(product) || /tiefkühl/.test(source)) return 'Frozen Food';
  if (/flammkuchen|pizza|lasagne|fertiggericht|fertigmahlzeit|menüschale|ravioli.*(?:dose|fertig)/.test(product) && !/teig|boden|böden|sauce|soße|gewürz|stick/.test(product)) return 'Ready Meals';
  if (/dessert|pudding|mousse|joghurt|yoghurt|quark|skyr|kefir|milch|käse|gouda|mozzarella|butter|sahne|frischkäse|eier|camembert|cheddar|feta|parmesan|mascarpone|cream cheese|cheese|\bmilk\b/.test(product) && !/käsekuchen|leberkäse|eierlikör/.test(product)) return 'Dairy & Eggs';
  if (/lachs|fisch|garnelen|forelle|muschel|thunfisch|shrimp|salmon|seafood/.test(product)) return 'Fish & Seafood';
  if (/schwein|rippchen|rippen|sparerib|fleisch|steak|hack|filet|wurst|salami|schnitzel|braten|hähnchen|huhn|pute|speck|schinken|bacon|bockwurst|\bente\b|\bgans\b|chicken|pork|\bbeef\b|rind/.test(product) && !/fischfilet|lachsfilet/.test(product)) return 'Meat & Poultry';
  if (/brot|brötchen|baguette|toast|croissant|bagel|semmel/.test(product) && !/brotaufstrich/.test(product)) return 'Bakery';
  if (/schokolade|praline|keks|gebäck|kuchen|chips|snack|cracker|popcorn|süßware|bonbon|gummibär|waffel|lebkuchen|marzipan|speiseeis|sorbet/.test(product)) return 'Sweets & Snacks';
  if (/wasser|saft|cola|limo|alkoholfrei|mineralwasser|getränk|smoothie|brause|energy drink|nektar|iced tea|eistee/.test(product) && !/weinessig|bierwurst|bierschinken|wein|bier|sekt|champagner|whisky|vodka|likör/.test(product)) return 'Non-alcoholic Drinks';
  if (/apfel|äpfel|birne|banane|beere|beeren|traube|zitrone|orange|mandarine|avocado|gemüse|salat|kartoffel|tomate|gurke|paprika|kohl|möhr|karotte|zwiebel|pilz|mango|ananas|melone|porree|spargel|rucola|brokkoli|zucchini|kürbis|spinat|radies|knoblauch|kiwi|ingwer|aubergine|sellerie|pflaume|himbeer|pfirsich|grapefruit|berries|apple|carrot|onion/.test(product)) return 'Fruit & Vegetables';
  if (/nudel|pasta|spaghetti|\breis\b|linsen|bohnen|erbsen|mehl|zucker|honig|müsli|flocken|nüsse|salz|pfeffer|gewürz|essig|\böl\b|soße|sauce|suppe|konfitüre|marmelade|konserve|tortilla|gnocchi|couscous|kaffee|espresso|tee\b|senf|pesto|brühe|quinoa/.test(product)) return 'Pantry';
  if (/^(?:molkereiprodukte & eier|molkereiprodukte, fette)$/.test(source)) return 'Dairy & Eggs';
  if (/^(?:fleisch, geflügel, wurst)$/.test(source)) return 'Meat & Poultry';
  if (/^fisch$/.test(source)) return 'Fish & Seafood';
  if (/^backwaren$/.test(source)) return 'Bakery';
  return 'Other';
}

// Exclude age-restricted products from offer browsing; ambiguous items stay hidden.
export function isRestrictedOffer(title: string, brand = ''): boolean {
  const text = `${title} ${brand}`.toLocaleLowerCase('de-DE');
  if (/alkoholfrei|alcohol[- ]free|ohne alkohol/.test(text) && !/tabak|zigarett|vape|nikotin/.test(text)) return false;
  const comparable = text.replace(/weinessig|weintraub\w*|bierwurst|bierschinken|schwein/g, '');
  return /(?:\b(?:bier|wein|sekt|vodka|wodka|gin|rum|whisky|whiskey|likör|champagner|prosecco|schnaps|spirituosen|tequila|cognac|grappa|cider|radler|pils|lager|tabak|zigaretten|zigarett|vape|nikotin|tobacco|cigarettes|alcohol|beer|wine)\b|(?:bier|wein|likör|whisky|wodka|tabak|zigaretten|nikotin|champagner|prosecco)(?:flasche|dose|fass|brand|schorle|punsch|fässchen|likör|mischgetränk|zigaretten)?)/iu.test(comparable);
}
