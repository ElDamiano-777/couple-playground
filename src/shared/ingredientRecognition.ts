/** Local ingredient identities. Aliases identify food, not recipe amounts or stored data. */
const definitions = `
carrot|carrot|carrot,carrots,karotte,karotten,möhre,möhren
potato|potato|potato,potatoes,kartoffel,kartoffeln,speisekartoffeln
sweet potato|potato|sweet potato,sweet potatoes,süßkartoffel,süßkartoffeln
onion|onion|onion,onions,zwiebel,zwiebeln
red onion|onion|red onion,red onions,rote zwiebel,rote zwiebeln
shallot|onion|shallot,shallots,schalotte,schalotten
garlic|garlic|garlic,garlic clove,garlic cloves,knoblauch,knoblauchzehe,knoblauchzehen
spring onion|onion|spring onion,spring onions,scallion,scallions,frühlingszwiebel,frühlingszwiebeln
leek|herb|leek,leeks,lauch,porree
bell pepper|pepper|bell pepper,bell peppers,paprika,paprikaschote,paprikaschoten,red bell pepper,rote paprika
chili|pepper|chili,chilli,chili pepper,chilischote,chilischoten
cucumber|cucumber|cucumber,cucumbers,gurke,gurken
zucchini|vegetables|zucchini,courgette,courgettes
avocado|vegetables|avocado,avocados
broccoli|broccoli|broccoli,brokkoli
cauliflower|vegetables|cauliflower,blumenkohl
cabbage|vegetables|cabbage,kohl,weißkohl
red cabbage|vegetables|red cabbage,rotkohl,blaukraut
kale|vegetables|kale,grünkohl
spinach|spinach|spinach,spinat
lettuce|lettuce|lettuce,salad,salat,kopfsalat
rocket|herb|rocket,arugula,rucola
celery|vegetables|celery,sellerie,stangensellerie
fennel|vegetables|fennel,fenchel
asparagus|vegetables|asparagus,spargel
artichoke|vegetables|artichoke,artichokes,artischocke,artischocken
aubergine|vegetables|aubergine,aubergines,eggplant
radish|vegetables|radish,radishes,radieschen
beetroot|vegetables|beetroot,beet,rote bete
pumpkin|vegetables|pumpkin,kürbis
butternut squash|vegetables|butternut squash,butternut kürbis
corn|vegetables|corn,sweetcorn,mais,zuckermais
peas|beans|peas,pea,erbsen,erbse
mushroom|mushroom|mushroom,mushrooms,champignon,champignons,pilze,pilz
shiitake|mushroom|shiitake,shiitake mushrooms,shiitake pilze
porcini|mushroom|porcini,steinpilz,steinpilze
tomato|tomato|tomato,tomatoes,tomate,tomaten
cherry tomato|tomato|cherry tomato,cherry tomatoes,kirschtomaten,cherrytomaten
apple|apple|apple,apples,apfel,äpfel
banana|banana|banana,bananas,banane,bananen
orange|orange|orange,oranges,orangen
lemon|lemon|lemon,lemons,zitrone,zitronen
lime|lime|lime,limes,limette,limetten
berries|berries|berries,berry,beeren
strawberry|berries|strawberry,strawberries,erdbeere,erdbeeren
raspberry|berries|raspberry,raspberries,himbeere,himbeeren
blueberry|berries|blueberry,blueberries,heidelbeere,heidelbeeren,blaubeeren
grapes|grapes|grapes,grape,trauben,weintrauben
pear|fruit|pear,pears,birne,birnen
peach|fruit|peach,peaches,pfirsich,pfirsiche
mango|fruit|mango,mangos
pineapple|fruit|pineapple,ananas
coconut|coconut|coconut,kokosnuss,kokos
pomegranate|fruit|pomegranate,granatapfel
apricot|fruit|apricot,apricots,aprikose,aprikosen
plum|fruit|plum,plums,pflaume,pflaumen
kiwi|fruit|kiwi,kiwis
chicken|chicken|chicken,chicken breast,chicken breasts,hähnchen,hähnchenbrust,hühnerfleisch,hähnchenbrustfilet
chicken thigh|chicken|chicken thighs,chicken thigh,hähnchenschenkel,hähnchenkeulen
turkey|turkey|turkey,turkey breast,pute,putenbrust
beef|beef|beef,rind,rindfleisch
beef mince|beef|beef mince,ground beef,rinderhack,rinderhackfleisch
pork|pork|pork,pork loin,schwein,schweinefleisch,schweinelende
lamb|meat|lamb,lamm,lammfleisch
bacon|ham|bacon,speck
ham|ham|ham,schinken
salami|salami|salami
sausage|sausages|sausage,sausages,wurst,würstchen,bratwurst
fish|fish|fish,fish fillet,white fish fillet,fisch,fischfilet,weißfischfilet
salmon|fish|salmon,lachs
cod|fish|cod,kabeljau,dorsch
tuna|fish|tuna,thunfisch
prawns|shrimp|prawns,prawn,shrimp,shrimps,king prawns,garnelen,garnele,riesengarnelen
mussels|seafood|mussels,muschel,muscheln
squid|seafood|squid,calamari,tintenfisch
eggs|egg|egg,eggs,ei,eier
milk|milk|milk,milch,vollmilch
cream|cream|cream,sahne,schlagsahne
sour cream|cream|sour cream,saure sahne,schmand
creme fraiche|cream|crème fraîche,creme fraiche
plain yogurt|yogurt|yogurt,yoghurt,plain yogurt,naturjoghurt,joghurt
quark|creamCheese|quark,speisequark
butter|butter|butter
cheese|cheese|cheese,käse
feta|cheese|feta,schafskäse
mozzarella|mozzarella|mozzarella
parmesan|parmesan|parmesan,parmigiano
gouda|gouda|gouda
emmental|emmental|emmental,emmentaler
cream cheese|creamCheese|cream cheese,frischkäse
ricotta|creamCheese|ricotta
mascarpone|creamCheese|mascarpone
rice|rice|rice,reis
risotto rice|rice|risotto rice,risottoreis,arborio rice
pasta|pasta|pasta,nudeln,nudel
spaghetti|spaghetti|spaghetti
penne|penne|penne
fusilli|fusilli|fusilli
farfalle|farfalle|farfalle
macaroni|macaroni|macaroni,makaroni
lasagna sheets|pasta|lasagna sheets,lasagneplatten,lasagneblätter
orzo|pasta|orzo,kritharaki
gnocchi|gnocchi|gnocchi
noodles|noodles|noodles
couscous|grain|couscous,kuskus
bulgur|grain|bulgur
quinoa|grain|quinoa
barley|grain|barley,gerste,graupen
oats|grain|oats,oatmeal,haferflocken
bread|bread|bread,brot
pita|bread|pita,pita bread,pitabrötchen
tortilla|bread|tortilla,tortillas
chickpeas|beans|chickpea,chickpeas,kichererbse,kichererbsen
kidney beans|beans|kidney beans,kidneybohnen
black beans|beans|black beans,schwarze bohnen
white beans|beans|white beans,weiße bohnen
beans|beans|beans,bean,bohnen,bohne
green beans|greenBeans|green beans,grüne bohnen,grüne bohne,bohnen grün
lentils|beans|lentils,lentil,linsen,linse,dry lentils,getrocknete linsen
red lentils|beans|red lentils,rote linsen
tofu|tofu|tofu
olive oil|oil|olive oil,olivenöl
sunflower oil|oil|sunflower oil,sonnenblumenöl
sesame oil|oil|sesame oil,sesamöl
cooking oil|oil|oil,cooking oil,öl,speiseöl
fat for baking|butter|fett für die form,grease for the pan
coconut milk|coconutMilk|coconut milk,kokosmilch
soy milk|milk|soy milk,sojamilch
oat milk|milk|oat milk,hafermilch
salt|salt|salt,salz
black pepper|blackPepper|black pepper,peppercorns,schwarzer pfeffer,pfeffer
white pepper|blackPepper|white pepper,weißer pfeffer
sugar|sugar|sugar,zucker
brown sugar|sugar|brown sugar,brauner zucker
flour|flour|flour,mehl,weizenmehl
cornstarch|flour|cornstarch,cornflour,speisestärke,maisstärke
baking powder|baking|baking powder,backpulver
baking soda|baking|baking soda,natron
yeast|baking|yeast,hefe,trockenhefe
cocoa|baking|cocoa,cocoa powder,kakao,kakaopulver
vanilla|spice|vanilla,vanille,vanilla extract,vanilleextrakt
cinnamon|spice|cinnamon,zimt
cumin|spice|cumin,kreuzkümmel
coriander|herb|coriander,cilantro,koriander
oregano|herb|oregano
basil|herb|basil,basilikum
parsley|herb|parsley,petersilie
thyme|herb|thyme,thymian
rosemary|herb|rosemary,rosmarin
dill|herb|dill
mint|herb|mint,minze
chives|herb|chives,schnittlauch
bay leaf|herb|bay leaf,bay leaves,lorbeerblatt,lorbeerblätter
ginger|ginger|ginger,ginger puree,ingwer,ingwerpaste
nutmeg|spice|nutmeg,muskat,muskatnuss
paprika powder|spice|paprika powder,smoked paprika,paprikapulver,geräuchertes paprikapulver
curry powder|spice|curry powder,currypulver
garam masala|spice|garam masala
spice mix|spice|spice mix,spice blend,indonesian style spice mix,gewürzmischung,gewürz
chicken stock|stock|chicken stock,chicken broth,chicken stock paste,hühnerbrühe,hühnerbrühepaste
vegetable stock|stock|vegetable stock,vegetable broth,gemüsebrühe,gemüsefond
beef stock|stock|beef stock,beef broth,rinderbrühe,rinderfond
stock|stock|stock,broth,broth powder,stock powder,brühe,brühepulver,etwas brühepulver
soy sauce|sauce|soy sauce,sojasauce,sojasoße
fish sauce|sauce|fish sauce,fischsauce,fischsoße
mustard|sauce|mustard,senf
vinegar|sauce|vinegar,essig
balsamic vinegar|sauce|balsamic vinegar,balsamico
honey|sauce|honey,honig
mayonnaise|sauce|mayonnaise,mayo
ketchup|sauce|ketchup
hot sauce|sauce|hot sauce,chilisauce
canned tomatoes|tomatoSauce|canned tomatoes,tinned tomatoes,tomaten aus der dose,stückige tomaten
tomato paste|tomatoSauce|tomato paste,tomato puree,tomatenmark
passata|tomatoSauce|passata,passierte tomaten
peanut butter|nuts|peanut butter,erdnussbutter
peanuts|nuts|peanut,peanuts,erdnuss,erdnüsse
almonds|nuts|almond,almonds,mandel,mandeln
walnuts|nuts|walnut,walnuts,walnuss,walnüsse
cashews|nuts|cashew,cashews,cashewkerne
hazelnuts|nuts|hazelnut,hazelnuts,haselnuss,haselnüsse
sesame seeds|seeds|sesame seeds,sesam,sesamsamen
sunflower seeds|seeds|sunflower seeds,sonnenblumenkerne
pumpkin seeds|seeds|pumpkin seeds,kürbiskerne
chia seeds|seeds|chia seeds,chiasamen
flaxseed|seeds|flaxseed,linseed,leinsamen
olives|vegetables|olives,olive,oliven
capers|vegetables|capers,kapern
water|water|water,wasser
apple juice|juice|apple juice,apfelsaft
orange juice|juice|orange juice,orangensaft
apple cider vinegar|sauce|apple cider vinegar,apfelessig
rice vinegar|sauce|rice vinegar,reisessig
teriyaki sauce|sauce|teriyaki sauce,teriyakisauce
worcestershire sauce|sauce|worcestershire sauce,worcestersauce
oyster sauce|sauce|oyster sauce,austernsauce
sriracha|sauce|sriracha
maple syrup|sauce|maple syrup,ahornsirup
chili powder|spice|chili powder,chilipulver
curry paste|spice|curry paste,currypaste
cardamom|spice|cardamom,kardamom
turmeric|spice|turmeric,kurkuma
cloves spice|spice|cloves spice,clove spice,gewürznelken,nelkengewürz
star anise|spice|star anise,sternanis
sesame paste|nuts|tahini,sesame paste,tahina
sun dried tomatoes|tomato|sun dried tomatoes,getrocknete tomaten
canned tuna|fish|canned tuna,tinned tuna,thunfisch aus der dose
sardines|fish|sardines,sardinen
trout|fish|trout,forelle
haddock|fish|haddock,schellfisch
chorizo|sausages|chorizo
prosciutto|ham|prosciutto
paneer|cheese|paneer
halloumi|cheese|halloumi
cottage cheese|creamCheese|cottage cheese,hüttenkäse,körniger frischkäse
sourdough|bread|sourdough,sourdough bread,sauerteigbrot
breadcrumbs|grain|breadcrumbs,paniermehl,semmelbrösel
rice noodles|noodles|rice noodles,reisnudeln
udon|noodles|udon,udon noodles,udonnudeln
ramen|noodles|ramen,ramen noodles,ramennudeln
buckwheat|grain|buckwheat,buchweizen
edamame|beans|edamame
soy beans|beans|soybeans,soy beans,sojabohnen
pumpkin puree|vegetables|pumpkin puree,kürbispüree
canned coconut milk|coconutMilk|canned coconut milk,kokosmilch aus der dose
coconut flakes|coconut|coconut flakes,kokosraspeln
pistachios|nuts|pistachios,pistazien
pecans|nuts|pecans,pekannüsse
poppy seeds|seeds|poppy seeds,mohn,mohnsamen
`;
export type IngredientRecognition = { identity: string | null; visual: string; match: 'exact' | 'synonym' | 'related' | 'unknown'; alias?: string };
export const ingredientIdentities = definitions.trim().split('\n').map(line => {
  const [identity, visual, names] = line.split('|');
  return { identity, visual, aliases: names.split(',') };
});
export const normalizeIngredient = (value: string) => value.toLocaleLowerCase('de-DE').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, ' ').trim().replace(/\s+/g, ' ');
const aliases = ingredientIdentities.flatMap(entry => entry.aliases.map(alias => ({ ...entry, alias, key: normalizeIngredient(alias) }))).sort((a,b) => b.key.length-a.key.length);
/** Match full names first, then whole-word phrases. Never rewrite the original ingredient. */
export function recognizeIngredient(value: string): IngredientRecognition {
  const name = normalizeIngredient(value);
  if (!name || name === 'pepper') return { identity:null, visual:'ingredient', match:'unknown' };
  const exact = aliases.find(entry => entry.key === name);
  if (exact) return { identity:exact.identity, visual:exact.visual, match:normalizeIngredient(exact.identity) === name ? 'exact' : 'synonym', alias:exact.alias };
  const padded = ` ${name} `;
  const match = aliases.find(entry => entry.key.length >= 4 && padded.includes(` ${entry.key} `));
  return match ? { identity:match.identity, visual:match.visual, match:'related', alias:match.alias } : { identity:null, visual:'ingredient', match:'unknown' };
}
