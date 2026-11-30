// Use specific product types before flavor words. Retailer sections are useful
// only when they describe one product family; campaign sections are ambiguous.
const otherMerchandise = /adventsgesteck|weihnachtsstern|\p{L}pflanz|pflanzensamen|topfpflanz|zimmerpflanz|amaryllis|orchidee|blumenstrauß|schnittblumen|blumentopf|kranz|kerze|pfanne|kochtopf|spielzeug/u;
const petProducts = /tiernahrung|tierfutter|katzenfutter|hundefutter|katzenstreu|(?:katzen|hunde)[ -]?(?:snack|menü|leckerli|nass|trocken|spielzeug)|whiskas|sheba|pedigree|frolic|purina|\bpet food\b/;
const household = /waschmittel|spülmittel|spülmasch|reiniger|reinigung|toilettenpapier|küchenrolle|zahnpasta|zahnbürste|cremeseife|duschgel|shampoo|windel|feuchttücher|kosmetik|\bdeo\b|bodylotion|handcreme|gesichtscreme|seife|taschentücher|müllbeutel|haushaltspapier/;

export function foodGroup(title: string, brand = '', category = ''): string | null {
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

// Exclude age-restricted products from offer browsing; ambiguous items stay hidden.
export function isRestrictedOffer(title: string, brand = ''): boolean {
  const text = `${title} ${brand}`.toLocaleLowerCase('de-DE');
  if (/alkoholfrei|alcohol[- ]free|ohne alkohol/.test(text) && !/tabak|zigarett|vape|nikotin/.test(text)) return false;
  const comparable = text.replace(/weinessig|weintraub\w*|bierwurst|bierschinken|schwein/g, '');
  return /(?:\b(?:bier|wein|sekt|vodka|wodka|gin|rum|whisky|whiskey|likör|champagner|prosecco|schnaps|spirituosen|tequila|cognac|grappa|cider|radler|pils|lager|tabak|zigaretten|zigarett|vape|nikotin|tobacco|cigarettes|alcohol|beer|wine)\b|(?:bier|wein|likör|whisky|wodka|tabak|zigaretten|nikotin|champagner|prosecco)(?:flasche|dose|fass|brand|schorle|punsch|fässchen|likör|mischgetränk|zigaretten)?)/iu.test(comparable);
}
