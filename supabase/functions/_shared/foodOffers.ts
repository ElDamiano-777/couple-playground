const groups = [
  ['Obst & Gemüse', /apfel|äpfel|birne|banane|beere|traube|zitrone|orange|mandarine|avocado|gemüse|salat|kartoffel|tomate|gurke|paprika|kohl|möhr|karotte|zwiebel|pilz|mango|ananas|melone|porree|spargel|rucola|brokkoli|zucchini|kürbis|spinat|radies|knoblauch|kiwi|kaki|ingwer|aubergine|sellerie|lauch|pflaume|himbeer|pfirsich|grapefruit|grape|berries|apple|carrot|onion/],
  ['Milchprodukte & Eier', /milch|joghurt|yoghurt|quark|käse|gouda|mozzarella|skyr|kefir|butter|sahne|frischkäse|eier|camembert|cheddar|raclette|feta|parmesan|mascarpone|grana padano|cream|cheese|milk/],
  ['Fleisch, Fisch & Alternativen', /fleisch|steak|hack|filet|wurst|salami|schnitzel|braten|hähnchen|pute|speck|schinken|lachs|fisch|garnelen|forelle|muschel|bacon|bockwurst|ente\b|gans\b|tofu|tempeh|chicken|salmon/],
  ['Getränke', /wasser|saft|cola|limo|bier|radler|wein|sekt|prosecco|champagner|whisk|vodka|wodka|gin\b|likör|punsch|alkoholfrei|mineralwasser|kaffee|espresso|tee\b|getränk|smoothie|rum\b|cognac|aperitif|spritz|korn\b|schnaps|brause|energy drink|nektar/],
  ['Babynahrung', /babynahrung|babybrei|säuglingsmilch|anfangsmilch|folgemilch|kindermilch|quetschie|getreidebrei|obstgläschen/],
  ['Brot, Vorrat & Süßes', /brot|brötchen|baguette|toast|kuchen|nudel|pasta|spaghetti|\breis\b|linsen|bohnen|erbsen|mehl|zucker|honig|müsli|flocken|keks|gebäck|schokolade|praline|nüsse|chips|snack|salz|pfeffer|gewürz|essig|öl\b|soße|sauce|suppe|cracker|konfitüre|marmelade|pizza|lasagne|sorbet|speiseeis|croissant|stollen|lebkuchen|waffel|marzipan|pudding|dessert|konserve|wraps|tortilla|gummi(bär|bonbon)|süßware|gnocchi|knödel|pommes|raclette|grieß|couscous|spekulatius|panettone|pistazie|mandel|balsamico|mayonnaise|ket(ch|sch)up|senf|pesto|oblate|bouillon|brühe|sirup|brotausstrich|quinoa|thunfisch/],
] as const;

const nonFood = /tiernahrung|tierfutter|katzenfutter|hundefutter|katzenstreu|(?:katzen|hunde)[ -]?(?:snack|menü|leckerli|nass|trocken)|whiskas|felix|sheba|pedigree|frolic|purina|adventsgesteck|weihnachtsstern|\p{L}pflanz|pflanzensamen|topfpflanz|zimmerpflanz|amaryllis|orchidee|blumenstrauß|schnittblumen|blumentopf|kranz|kerze|duft|waschmittel|spülmittel|spülmasch|reiniger|reinigung|toilettenpapier|küchenrolle|zahnpasta|zahnbürste|cremeseife|duschgel|shampoo|windel|feuchttücher|kosmetik|deo\b|bodylotion|handcreme|gesichtscreme|pfanne|kochtopf|spielzeug|futter/u;

export function foodGroup(title: string, brand = '', category = ''): string | null {
  const product = `${title} ${brand}`.toLocaleLowerCase('de-DE');
  const source = category.toLocaleLowerCase('de-DE').trim();
  if (nonFood.test(product) || /^(?:tiernahrung|drogerie|haushalt|kosmetik)(?:$|\s|,)/.test(source)) return null;
  if (groups[4][1].test(product)) return groups[4][0];
  if (/wein|bier|radler|sekt|prosecco|champagner|whisk|vodka|wodka|gin\b|likör|rum\b|cognac|aperitif|spritz|schnaps|spirituos|tequila|grappa|brandy|obstbrand/.test(product)
    && !/alkoholfrei|0[,.]0|weinessig|weintraub|bierwurst|bierschinken|glühweingewürz/.test(product)) return 'Alkohol';
  if (/käse|gouda|mozzarella|camembert|cheddar|raclette|feta|parmesan|grana padano|cheese/.test(product)
    && !/kuchen|gebäck|pizza|sauce|soße|leberkäse/.test(product)) return 'Käse';
  for (const [group, pattern] of groups) if (pattern.test(product)) return group;
  if (/^(?:fleisch, wurst & fisch|fleisch, geflügel, wurst|fisch)$/.test(source)) return groups[2][0];
  if (/^(?:molkereiprodukte & eier|molkereiprodukte, fette)$/.test(source)) return groups[1][0];
  if (/^(?:getränke|getränke, spirituosen)$/.test(source)) return groups[3][0];
  if (/^(?:süßwaren & knabberartikel|kaffee, tee, süßwaren, knabberartikel|feinkost, konserven|grundnahrungsmittel|kaffee & tee|backwaren)$/.test(source)) return groups[5][0];
  if (/^(?:tiefkühlkost|tiefkühlprodukte|lebensmittel)$/.test(source)) return 'Weitere Lebensmittel';
  return null;
}
