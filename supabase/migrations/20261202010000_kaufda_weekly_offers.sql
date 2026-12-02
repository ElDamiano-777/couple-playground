-- Weekly Düren brochures. Only unconditional, fixed-price articles are imported.
begin;
alter table public.offer_import_runs drop constraint offer_import_runs_store_check;
alter table public.offer_import_runs add constraint offer_import_runs_store_check check (store in ('kaufland','aldi_sued','lidl','rewe','netto','edeka'));

create table public.kaufda_import_queue (
  id bigint generated always as identity primary key,
  run_id uuid not null references public.offer_import_runs(id) on delete cascade,
  store text not null check (store in ('netto','rewe','lidl','edeka')),
  stage text not null check (stage in ('listing','pages')),
  url text not null,
  brochure_id uuid,
  request_id bigint,
  sent_at timestamptz,
  status text not null default 'queued' check (status in ('queued','sent','done','failed'))
);
alter table public.kaufda_import_queue enable row level security;
revoke all on public.kaufda_import_queue from public, anon, authenticated;

create function public.kaufda_start_import(initial boolean default false) returns void language plpgsql security definer set search_path = '' as $$
declare s text; run uuid; path text;
begin
  if not initial and ((now() at time zone 'Europe/Berlin')::time < time '06:00' or (now() at time zone 'Europe/Berlin')::time >= time '07:00') then return; end if;
  update public.offer_import_runs set status='failed', error='Previous run did not finish', finished_at=now() where store in ('netto','rewe','lidl','edeka') and status='running';
  update public.kaufda_import_queue set status='failed' where status in ('sent','queued');
  foreach s in array array['netto','rewe','lidl','edeka'] loop
    path := case s when 'netto' then 'Netto-Marken-Discount/p-r9' when 'rewe' then 'REWE/p-r101' when 'lidl' then 'Lidl/p-r74' else 'EDEKA/p-r107' end;
    insert into public.offer_import_runs(store) values (s) returning id into run;
    insert into public.kaufda_import_queue(run_id,store,stage,url) values(run,s,'listing','https://www.kaufda.de/Dueren/'||path);
  end loop;
end $$;

create function public.kaufda_parse_listing(content text, q public.kaufda_import_queue) returns void language plpgsql security definer set search_path = '' as $$
declare payload jsonb; brochure jsonb; bid uuid; raw text;
begin
  raw := substring(content from '<script id="__NEXT_DATA__" type="application/json">(.*?)</script>');
  if raw is null then raise exception 'Brochure data missing'; end if;
  payload := raw::jsonb;
  brochure := payload #> '{props,pageProps,pageInformation,brochures,viewer,0}';
  bid := (brochure->>'contentId')::uuid;
  if bid is null or (brochure->>'validFrom')::timestamptz > now() + interval '24 hours' or (brochure->>'validUntil')::timestamptz < now() then raise exception 'First brochure missing or not currently valid'; end if;
  insert into public.kaufda_import_queue(run_id,store,stage,url,brochure_id) values(q.run_id,q.store,'pages',
    'https://content-viewer-be.kaufda.de/v1/brochures/'||bid||'/pages?partner=kaufda_web&brochureKey=&lat=50.7998&lng=6.48696',bid);
end $$;

create function public.kaufda_parse_pages(content text, q public.kaufda_import_queue) returns integer language plpgsql security definer set search_path = '' as $$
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
      if date_to < date_from or date_to-date_from > 31 or date_to < (now() at time zone 'Europe/Berlin')::date then continue; end if;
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

create function public.kaufda_process_import() returns void language plpgsql security definer set search_path = '' as $$
declare q public.kaufda_import_queue; response record; failure text; count_saved integer;
begin
  if to_regclass('net._http_response') is null or to_regprocedure('net.http_get(text,jsonb,jsonb,integer)') is null then return; end if;
  perform pg_advisory_xact_lock(hashtext('kaufda_process_import'));
  select * into q from public.kaufda_import_queue where status='sent' order by id limit 1;
  if found then
    execute 'select status_code, content, timed_out, error_msg from net._http_response where id=$1' into response using q.request_id;
    if response is null and q.sent_at > now()-interval '10 minutes' then return; end if;
    failure := case when response is null then 'No answer' when response.timed_out then 'Timed out' when response.status_code is distinct from 200 then 'HTTP '||coalesce(response.status_code::text,response.error_msg,'?') end;
    if failure is null then
      begin
        if q.stage='listing' then perform public.kaufda_parse_listing(response.content,q);
        else count_saved := public.kaufda_parse_pages(response.content,q); end if;
      exception when others then failure := left(sqlerrm,200); end;
    end if;
    update public.kaufda_import_queue set status=case when failure is null then 'done' else 'failed' end where id=q.id;
    if failure is not null then
      update public.offer_import_runs set status='failed',error=left(failure,300),finished_at=now() where id=q.run_id;
      update public.kaufda_import_queue set status='failed' where run_id=q.run_id and status='queued';
    elsif q.stage='pages' then
      update public.offer_import_runs set status='ok',offer_count=count_saved,finished_at=now() where id=q.run_id;
    end if;
  end if;
  select * into q from public.kaufda_import_queue where status='queued' order by id limit 1;
  if found then
    execute 'select net.http_get(url := $1, headers := $2, timeout_milliseconds := 30000)' into q.request_id
      using q.url,jsonb_build_object('User-Agent','TogetherOffersBot/1.0 (personal use)','Accept-Language','de-DE');
    update public.kaufda_import_queue set status='sent',request_id=q.request_id,sent_at=now() where id=q.id;
  end if;
  delete from public.kaufda_import_queue where run_id in (select id from public.offer_import_runs where started_at < now()-interval '14 days');
end $$;
revoke all on function public.kaufda_start_import(boolean), public.kaufda_process_import(), public.kaufda_parse_listing(text,public.kaufda_import_queue), public.kaufda_parse_pages(text,public.kaufda_import_queue) from public, anon, authenticated;
do $$ begin
  if to_regprocedure('cron.schedule(text,text,text)') is not null then
    perform cron.schedule('together-kaufda-weekly','0 4,5 * * 1',$job$select public.kaufda_start_import()$job$);
    perform cron.schedule('together-kaufda-process','* * * * *',$job$select public.kaufda_process_import()$job$);
  end if;
  perform public.kaufda_start_import(true);
end $$;
commit;
