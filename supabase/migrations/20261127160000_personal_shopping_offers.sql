begin;

-- The existing household and favorite checks apply to both decisions.
alter table public.offer_match_rejections add column confirmed boolean not null default false;

-- Keep the purchase snapshot even when the source offer is removed.
alter table public.shopping_items add column purchase_plan jsonb
  check (purchase_plan is null or (jsonb_typeof(purchase_plan) = 'object' and jsonb_typeof(purchase_plan->'packs') is not distinct from 'array'
    and jsonb_typeof(purchase_plan->'group') is not distinct from 'string'
    and not jsonb_path_exists(purchase_plan, '$.packs[*] ? (@.store.type() != "string" || @.title.type() != "string" || @.brand.type() != "string" || @.from.type() != "string" || @.to.type() != "string" || @.price.type() != "number" || @.count.type() != "number")')
    and octet_length(purchase_plan::text) <= 20000));

grant insert (purchase_plan), update (purchase_plan) on public.shopping_items to authenticated;

-- New automatic imports use the same product rule as the catalog. Existing
-- import rows are filtered on read so no historical household data is removed.
create function public.skip_nonfood_offer_import() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.origin <> 'import' then return new; end if;
  if concat_ws(' ', new.title, new.brand) ~* $rule$tiernahrung|tierfutter|katzenfutter|hundefutter|katzenstreu|(?:katzen|hunde)[ -]?(?:snack|menü|leckerli|nass|trocken)|whiskas|felix|sheba|pedigree|frolic|purina|adventsgesteck|weihnachtsstern|[[:alpha:]]pflanz|pflanzensamen|topfpflanz|zimmerpflanz|amaryllis|orchidee|blumenstrauß|schnittblumen|blumentopf|kranz|kerze|duft|waschmittel|spülmittel|spülmasch|reiniger|reinigung|toilettenpapier|küchenrolle|zahnpasta|zahnbürste|cremeseife|duschgel|shampoo|windel|feuchttücher|kosmetik|deo\y|bodylotion|handcreme|gesichtscreme|pfanne|kochtopf|spielzeug|futter$rule$
    or btrim(new.category) ~* '^(tiernahrung|drogerie|haushalt|kosmetik)($|[[:space:],])'
    then return null; end if;
  if concat_ws(' ', new.title, new.brand) ~* $rule$apfel|äpfel|birne|banane|beere|traube|zitrone|orange|mandarine|avocado|gemüse|salat|kartoffel|tomate|gurke|paprika|kohl|möhr|karotte|zwiebel|pilz|mango|ananas|melone|porree|spargel|rucola|brokkoli|zucchini|kürbis|spinat|radies|knoblauch|kiwi|kaki|ingwer|aubergine|sellerie|lauch|pflaume|himbeer|pfirsich|grapefruit|grape|berries|apple|carrot|onion|milch|joghurt|yoghurt|quark|käse|gouda|mozzarella|skyr|kefir|butter|sahne|frischkäse|eier|camembert|cheddar|raclette|feta|parmesan|mascarpone|grana padano|cream|cheese|milk|fleisch|steak|hack|filet|wurst|salami|schnitzel|braten|hähnchen|pute|speck|schinken|lachs|fisch|garnelen|forelle|muschel|bacon|bockwurst|ente\y|gans\y|tofu|tempeh|chicken|salmon|wasser|saft|cola|limo|bier|radler|wein|sekt|prosecco|champagner|whisk|vodka|wodka|gin\y|likör|punsch|alkoholfrei|mineralwasser|kaffee|espresso|tee\y|getränk|smoothie|rum\y|cognac|aperitif|spritz|korn\y|schnaps|brause|energy drink|nektar|babynahrung|babybrei|säuglingsmilch|anfangsmilch|folgemilch|kindermilch|quetschie|getreidebrei|obstgläschen|brot|brötchen|baguette|toast|kuchen|nudel|pasta|spaghetti|\yreis\y|linsen|bohnen|erbsen|mehl|zucker|honig|müsli|flocken|keks|gebäck|schokolade|praline|nüsse|chips|snack|salz|pfeffer|gewürz|essig|öl\y|soße|sauce|suppe|cracker|konfitüre|marmelade|pizza|lasagne|sorbet|speiseeis|croissant|stollen|lebkuchen|waffel|marzipan|pudding|dessert|konserve|wraps|tortilla|gummi(bär|bonbon)|süßware|gnocchi|knödel|pommes|raclette|grieß|couscous|spekulatius|panettone|pistazie|mandel|balsamico|mayonnaise|ket(ch|sch)up|senf|pesto|oblate|bouillon|brühe|sirup|brotausstrich|quinoa|thunfisch$rule$
    or btrim(new.category) ~* '^(fleisch, wurst & fisch|fleisch, geflügel, wurst|fisch|molkereiprodukte & eier|molkereiprodukte, fette|süßwaren & knabberartikel|getränke|getränke, spirituosen|kaffee & tee|kaffee, tee, süßwaren, knabberartikel|feinkost, konserven|grundnahrungsmittel|tiefkühlkost|tiefkühlprodukte|backwaren|lebensmittel)$'
    then return new; end if;
  return null;
end $$;
revoke all on function public.skip_nonfood_offer_import() from public, anon, authenticated;
create trigger offers_food_import before insert or update on public.offers
for each row execute function public.skip_nonfood_offer_import();

-- Apply the reviewed changes atomically and fail when an existing entry changed.
-- Security invoker leaves all shopping and favorite policies in force.
create function public.save_purchase_preview(changes jsonb) returns void
language plpgsql security invoker set search_path = '' as $$
declare
  change jsonb;
  target uuid := public.current_household();
begin
  if target is null or jsonb_typeof(changes) is distinct from 'array' or jsonb_array_length(changes) > 100 then
    raise exception 'Invalid purchase preview';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(target::text, 0));
  for change in select value from jsonb_array_elements(changes) loop
    if (change->>'existingId') is null then
      insert into public.shopping_items(household_id, category, name, notes, favorite_id, purchase_plan)
      values (target, 'Home', change->>'name', coalesce(change->>'notes', ''), (change->>'favoriteId')::uuid, change->'plan');
    else
      update public.shopping_items
      set purchase_plan = change->'plan'
      where id = (change->>'existingId')::uuid and household_id = target and category = 'Home' and not bought
        and name = change->>'name' and notes = change->>'existingNotes'
        and purchase_plan is not distinct from nullif(change->'existingPlan', 'null'::jsonb);
      if not found then raise exception 'Recipe shopping list changed'; end if;
    end if;
  end loop;
end $$;
revoke all on function public.save_purchase_preview(jsonb) from public, anon;
grant execute on function public.save_purchase_preview(jsonb) to authenticated;

commit;
