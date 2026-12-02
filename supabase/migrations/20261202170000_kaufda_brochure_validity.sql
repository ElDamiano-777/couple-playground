-- Allow long-running imported brochures without changing screenshot limits.
begin;
do $$
declare constraint_name text; matches integer;
begin
  select count(*), min(conname) into matches, constraint_name from pg_constraint
    where conrelid = 'public.offers'::regclass and contype = 'c'
      and position('valid_to - valid_from' in pg_get_constraintdef(oid)) > 0;
  if matches <> 1 then raise exception 'Expected one offers validity constraint, found %', matches; end if;
  execute format('alter table public.offers drop constraint %I', constraint_name);
  alter table public.offers add constraint offers_validity_duration_check
    check (valid_to >= valid_from and valid_to - valid_from <= case when origin = 'import' then 366 else 31 end);
end $$;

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
      insert into public.offers(store,origin,household_id,source_id,title,brand,quantity_text,price_cents,regular_price_cents,base_price_text,category,valid_from,valid_to,source_url,created_by)
      values(q.store,'import',null,left(item->>'id',200),left(title,200),left(coalesce(product->>'brandName',''),120),left(coalesce(product #>> '{description,0,paragraph}',''),160),cents,
        case when regular is not null and (regular->>'min')::numeric between .01 and 10000 then round((regular->>'min')::numeric*100)::integer end,
        left(coalesce(deal->>'priceByBaseUnit',''),160),left(coalesce(product #>> '{categoryPaths,0,name}',''),80),date_from,date_to,'https://www.kaufda.de/contentViewer/static/'||q.brochure_id,null)
      on conflict (store,source_id,valid_from) where origin='import' do update set title=excluded.title,brand=excluded.brand,quantity_text=excluded.quantity_text,price_cents=excluded.price_cents,regular_price_cents=excluded.regular_price_cents,base_price_text=excluded.base_price_text,category=excluded.category,valid_to=excluded.valid_to,source_url=excluded.source_url,imported_at=now();
      saved := saved + 1;
    end loop;
  end loop;
  if saved=0 then raise exception 'No eligible offers found'; end if;
  return saved;
end $$;

-- Retry only Lidl after the earlier run encountered the old 31-day limit.
do $$ declare run uuid; begin
  insert into public.offer_import_runs(store) values ('lidl') returning id into run;
  insert into public.kaufda_import_queue(run_id,store,stage,url) values
    (run,'lidl','listing','https://www.kaufda.de/Dueren/Lidl/p-r74');
end $$;
commit;
