begin;

-- Import official thumbnail references. Household screenshot photos retain the
-- row's existing visibility and are limited to 20 KiB of decoded JPEG data.
alter table public.offers add column photo text;
alter table public.offers add constraint offers_photo_is_thumbnail check (
  photo is null or (origin = 'import' and length(photo) <= 550 and
    ((store = 'kaufland' and photo ~ '^https://kaufland[.]media[.]schwarz/is/image/schwarz/[A-Za-z0-9_-]+[?][A-Za-z0-9+/=]+$')
     or (store = 'aldi_sued' and photo ~ '^https://dm[.]emea[.]cms[.]aldi[.]cx/is/image/aldiprodeu/product/[^"?#[:space:]]+$')))
  or (origin = 'screenshot' and length(photo) <= 27331 and photo ~ '^data:image/jpeg;base64,[A-Za-z0-9+/]+={0,2}$')
);
grant insert (photo) on public.offers to authenticated;

create or replace function public.offers_parse_kaufland(content text, run uuid) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  start_at integer := strpos(content, '{"component":"OfferTemplate"');
  rest text;
  payload jsonb;
  category jsonb;
  item jsonb;
  saved integer := 0;
  heading text;
  name text;
begin
  if start_at = 0 then raise exception 'Kaufland offer data not found'; end if;
  rest := substr(content, start_at);
  payload := regexp_replace(left(rest, strpos(rest, '</script>') - 1), ';?\s*$', '')::jsonb;
  for category in select value from jsonb_array_elements(payload #> '{props,offerData,cycles,0,categories}') loop
    continue when coalesce((category->>'main')::boolean, false) is false or not public.offer_category_allowed(category->>'displayName');
    for item in select value from jsonb_array_elements(category->'offers') loop
      heading := public.offer_text(item->>'title');
      name := coalesce(nullif(public.offer_text(item->>'subtitle'), ''), nullif(heading, ''), public.offer_text(item->>'detailTitle'));
      continue when name = '' or public.offer_cents(item->>'price') is null or (item->>'salesFrom') is null or (item->>'salesTo') is null;
      insert into public.offers(store, origin, household_id, source_id, title, brand, quantity_text, price_cents, regular_price_cents, base_price_text, category, valid_from, valid_to, source_url, created_by, photo)
      values ('kaufland', 'import', null, left(item->>'offerId', 200), left(name, 200),
        left(case when nullif(public.offer_text(item->>'subtitle'), '') is not null then heading else '' end, 120),
        left(public.offer_text(item->>'unit'), 160), public.offer_cents(item->>'price'), public.offer_cents(item->>'formattedOldPrice'),
        left(btrim(public.offer_text(item->>'formattedBasePrice'), '()'), 160), left(public.offer_text(category->>'displayName'), 80),
        (item->>'salesFrom')::date, (item->>'salesTo')::date, 'https://filiale.kaufland.de/angebote/uebersicht.html', null, case when item->>'listImage' ~ '^https://kaufland[.]media[.]schwarz/is/image/schwarz/[A-Za-z0-9_-]+$'
          and item #>> '{listImageRenditions,150}' ~ '^[A-Za-z0-9+/=]{4,100}$'
          then (item->>'listImage') || '?' || (item #>> '{listImageRenditions,150}') end)
      on conflict (store, source_id, valid_from) where origin = 'import' do update set
        photo = coalesce(excluded.photo, public.offers.photo), title = excluded.title, brand = excluded.brand, quantity_text = excluded.quantity_text, price_cents = excluded.price_cents,
        regular_price_cents = excluded.regular_price_cents, base_price_text = excluded.base_price_text, category = excluded.category,
        valid_to = excluded.valid_to, imported_at = now();
      if found then saved := saved + 1; end if;
    end loop;
  end loop;
  update public.offer_import_runs set offer_count = offer_count + saved where id = run;
  return saved;
end $$;

create or replace function public.offers_parse_aldi_page(content text, run uuid, offer_date date, theme text, page_url text) returns integer
language plpgsql security definer set search_path = '' as $$
declare tile text; saved integer := 0; name text; price integer;
begin
  for tile in select part from unnest(string_to_array(content, 'id="product-tile-')) with ordinality as split(part, position) where position > 1 loop
    name := public.offer_text(substring(tile from 'class="product-tile__name"[^>]*><p[^>]*>([^<]*)</p>'));
    price := public.offer_cents(substring(tile from 'class="base-price__regular"><(?:span|ins[^>]*)>([0-9]{1,5},[0-9]{2})[^0-9<]{0,8}€'));
    continue when name = '' or price is null or substring(tile from '^([0-9]{1,40})"') is null;
    insert into public.offers(store, origin, household_id, source_id, title, brand, quantity_text, price_cents, regular_price_cents, base_price_text, category, valid_from, valid_to, source_url, created_by, photo)
    values ('aldi_sued', 'import', null, substring(tile from '^([0-9]{1,40})"'), left(name, 200),
      left(public.offer_text(substring(tile from 'class="product-tile__brandname"[^>]*><p[^>]*>([^<]*)</p>')), 120),
      left(public.offer_text(substring(tile from 'class="product-tile__unit-of-measurement"><p>([^<]*)</p>')), 160), price,
      public.offer_cents(substring(tile from 'class="base-price__was-price"><del[^>]*>([0-9]{1,5},[0-9]{2})[^0-9<]{0,8}€')),
      left(btrim(public.offer_text(substring(tile from 'class="product-tile__comparison-price"><p>([^<]*)</p>')), '()'), 160),
      left(theme, 80), offer_date, offer_date + 6, left(page_url, 500), null, substring(tile from '<img class="base-image"[^>]* src="(https://dm[.]emea[.]cms[.]aldi[.]cx/is/image/aldiprodeu/product/[^"?#[:space:]]{1,255})"'))
    on conflict (store, source_id, valid_from) where origin = 'import' do update set
      photo = coalesce(excluded.photo, public.offers.photo), title = excluded.title, brand = excluded.brand, quantity_text = excluded.quantity_text, price_cents = excluded.price_cents,
      regular_price_cents = excluded.regular_price_cents, base_price_text = excluded.base_price_text, category = excluded.category,
      imported_at = now();
    if found then saved := saved + 1; end if;
  end loop;
  update public.offer_import_runs set offer_count = offer_count + saved where id = run;
  return saved;
end $$;

-- A free dinner slot can be booked from an offer without replacing a meal
-- that either household member already saved.
create function public.add_offer_recipe_dinner(p_recipe_id uuid, p_week_start date, p_day_index smallint)
returns public.meal_plan_items
language plpgsql security definer set search_path = '' as $$
declare
  home uuid := public.current_household();
  recipe_title text;
  result public.meal_plan_items;
begin
  if home is null or p_week_start is null or extract(isodow from p_week_start) <> 1
    or p_day_index is null or p_day_index not between 0 and 6 then
    raise exception 'Invalid meal slot';
  end if;
  select title into recipe_title from public.folder_entries
    where id = p_recipe_id and household_id = home and kind = 'recipe';
  if recipe_title is null then raise exception 'Recipe is not in this home'; end if;
  insert into public.meal_plan_items(household_id, week_start, day_index, meal_slot, recipe_id, title, created_by)
    values(home, p_week_start, p_day_index, 'Dinner', p_recipe_id, recipe_title, auth.uid())
    on conflict (household_id, week_start, day_index, meal_slot) do nothing returning * into result;
  if result.id is null then raise exception 'Dinner slot already planned' using errcode = '23505'; end if;
  return result;
end $$;
revoke all on function public.add_offer_recipe_dinner(uuid, date, smallint) from public, anon;
grant execute on function public.add_offer_recipe_dinner(uuid, date, smallint) to authenticated;

-- Fill photos for this week's current offers without interrupting a running import.
do $$ begin
  if not exists (select 1 from public.offer_import_runs where status = 'running') then
    perform public.offers_start_import();
  end if;
end $$;
commit;
