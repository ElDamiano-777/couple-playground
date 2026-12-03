-- Bonial image reuse remains disabled until permission for product photographs is confirmed.
begin;
create function public.kaufda_image_publication_allowed() returns boolean language sql immutable as $$ select false $$;

-- Only an unambiguous single product and a single product-level image qualify.
-- Brochure crops, variant sets, redirects, query strings and other hosts are rejected.
create function public.kaufda_product_image(item jsonb) returns text language plpgsql immutable set search_path = '' as $$
declare products jsonb := item->'products'; images jsonb; candidate text;
begin
  if jsonb_typeof(products) is distinct from 'array' or jsonb_array_length(products) <> 1 then return null; end if;
  images := products #> '{0,images}';
  if jsonb_typeof(images) is distinct from 'array' or jsonb_array_length(images) <> 1 then return null; end if;
  candidate := images #>> '{0,url}';
  if candidate ~ '^https://content-media[.]bonial[.]biz/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}[.]jpg$' then return candidate; end if;
  return null;
end $$;
revoke all on function public.kaufda_product_image(jsonb) from public, anon, authenticated;

alter table public.offers drop constraint offers_photo_is_thumbnail;
alter table public.offers add constraint offers_photo_is_thumbnail check (
  photo is null or (origin = 'import' and length(photo) <= 550 and
    ((store = 'kaufland' and photo ~ '^https://kaufland[.]media[.]schwarz/is/image/schwarz/[A-Za-z0-9_-]+[?][A-Za-z0-9+/=]+$')
     or (store = 'aldi_sued' and photo ~ '^https://dm[.]emea[.]cms[.]aldi[.]cx/is/image/aldiprodeu/product/[^"?#[:space:]]+$')
     or (store in ('lidl','rewe') and public.kaufda_image_publication_allowed() and photo ~ '^https://content-media[.]bonial[.]biz/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}[.]jpg$')))
  or (origin = 'screenshot' and length(photo) <= 27331 and photo ~ '^data:image/jpeg;base64,[A-Za-z0-9+/]+={0,2}$')
);


-- Favorites may retain the same narrowly approved retailer image as an offer.
alter table public.shopping_favorites drop constraint shopping_favorites_photo_check;
alter table public.shopping_favorites add constraint shopping_favorites_photo_check check (
  photo is null or (length(photo) <= 1400000 and (
    photo ~ '^data:image/(jpeg|png|webp);base64,'
    or photo ~* '^https://([a-z0-9-]+[.])*openfoodfacts[.]org(:[0-9]{1,5})?/[^[:space:]]*$'
    or photo ~ '^https://kaufland[.]media[.]schwarz/is/image/schwarz/[A-Za-z0-9_-]+[?][A-Za-z0-9+/=]+$'
    or photo ~ '^https://dm[.]emea[.]cms[.]aldi[.]cx/is/image/aldiprodeu/product/[^"?#[:space:]]+$'
    or (public.kaufda_image_publication_allowed() and photo ~ '^https://content-media[.]bonial[.]biz/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}[.]jpg$')
  ))
);

create or replace function public.kaufda_parse_pages(content text, q public.kaufda_import_queue) returns integer language plpgsql security definer set search_path = '' as $$
declare data jsonb; page jsonb; entry jsonb; item jsonb; product jsonb; deal jsonb; regular jsonb; validity jsonb; title text; cents integer; date_from date; date_to date; saved integer := 0;
begin
  data := content::jsonb;
  if jsonb_typeof(data->'contents') <> 'array' or jsonb_array_length(data->'contents') = 0 then raise exception 'No brochure pages'; end if;
  for page in select value from jsonb_array_elements(data->'contents') loop
    for entry in select value from jsonb_array_elements(coalesce(page->'offers','[]'::jsonb)) loop
      item := entry->'content'; product := item #> '{products,0}'; title := btrim(coalesce(product->>'name',''));
      -- Only the source's food and drink category is sufficiently specific.
      if not exists (select 1 from jsonb_array_elements(coalesce(product->'categoryPaths','[]'::jsonb)) as c(category)
        where category->>'id' = 'DE-104') then continue; end if;
      select value into deal from jsonb_array_elements(coalesce(item->'deals','[]'::jsonb))
        where value->>'type' in ('SALES_PRICE','SPECIAL_PRICE') and value->>'currencyCode'='EUR'
          and not exists (select 1 from jsonb_array_elements(coalesce(value->'conditions','[]'::jsonb)) as c(condition)
            where jsonb_typeof(condition) <> 'object' or condition - 'other' <> '{}'::jsonb
              or coalesce(condition->>'other','') !~* '^\s*((je|pro)(\s+(stück|stk\.?|st\.?|pckg\.?|packung|bund|topf|glas|btl\.?|kg|kiste))?)?\s*$')
          and coalesce(value->>'description','') !~* '(lidl[[:space:]]*plus|payback|coupon|kundenkarte|mit[[:space:]]+app|[0-9]+[[:space:]]*(für|fuer)|ab[[:space:]]+[0-9]+)'
          and coalesce(value->>'min','') ~ '^[0-9]+(\.[0-9]+)?$' and value->>'min'=value->>'max' limit 1;
      if title='' or deal is null or item->>'id' is null then continue; end if;
      cents := round((deal->>'min')::numeric*100)::integer;
      if cents < 1 or cents > 1000000 then continue; end if;
      validity := item #> '{publicationProfiles,0,validity}';
      if validity->>'startDate' is null or validity->>'endDate' is null then continue; end if;
      date_from := ((validity->>'startDate')::timestamptz at time zone 'Europe/Berlin')::date;
      date_to := ((validity->>'endDate')::timestamptz at time zone 'Europe/Berlin')::date;
      if date_to < date_from or date_to-date_from > 366 or date_to < (now() at time zone 'Europe/Berlin')::date then continue; end if;
      select value into regular from jsonb_array_elements(coalesce(item->'deals','[]'::jsonb)) where value->>'type'='REGULAR_PRICE' and coalesce(value->>'min','') ~ '^[0-9]+(\.[0-9]+)?$' and value->>'min'=value->>'max' limit 1;
      insert into public.offers(store,origin,household_id,source_id,title,brand,quantity_text,price_cents,regular_price_cents,base_price_text,category,valid_from,valid_to,source_url,created_by,photo)
      values(q.store,'import',null,left(item->>'id',200),left(title,200),left(coalesce(product->>'brandName',''),120),left(coalesce(product #>> '{description,0,paragraph}',''),160),cents,
        case when regular is not null and (regular->>'min')::numeric between .01 and 10000 then round((regular->>'min')::numeric*100)::integer end,
        left(coalesce(deal->>'priceByBaseUnit',''),160),left(coalesce(product #>> '{categoryPaths,0,name}',''),80),date_from,date_to,'https://www.kaufda.de/contentViewer/static/'||q.brochure_id,null,
        case when q.store in ('lidl','rewe') and public.kaufda_image_publication_allowed() then public.kaufda_product_image(item) end)
      on conflict (store,source_id,valid_from) where origin='import' do update set photo=case when public.offers.title=excluded.title and coalesce(public.offers.brand,'')=coalesce(excluded.brand,'') and coalesce(public.offers.quantity_text,'')=coalesce(excluded.quantity_text,'') then coalesce(excluded.photo,public.offers.photo) else public.offers.photo end,title=excluded.title,brand=excluded.brand,quantity_text=excluded.quantity_text,price_cents=excluded.price_cents,regular_price_cents=excluded.regular_price_cents,base_price_text=excluded.base_price_text,category=excluded.category,valid_to=excluded.valid_to,source_url=excluded.source_url,imported_at=now();
      saved := saved + 1;
    end loop;
  end loop;
  if saved=0 then raise exception 'No eligible offers found'; end if;
  return saved;
end $$;

commit;
