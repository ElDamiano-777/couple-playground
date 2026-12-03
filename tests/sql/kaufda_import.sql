\set ON_ERROR_STOP on
create role anon; create role authenticated;
create table public.offer_import_runs(id uuid primary key default gen_random_uuid(),store text not null constraint offer_import_runs_store_check check (store in ('kaufland','aldi_sued')),status text default 'running',error text default '',offer_count int default 0,started_at timestamptz default now(),finished_at timestamptz);
create table public.offers(id uuid primary key default gen_random_uuid(),store text,origin text,household_id uuid,source_id text,title text,brand text,quantity_text text,price_cents int,regular_price_cents int,base_price_text text,category text,valid_from date,valid_to date,source_url text,created_by uuid,imported_at timestamptz default now());
alter table public.offers add constraint offers_validity_old check (valid_to >= valid_from and valid_to - valid_from <= 31);
create unique index offers_import_unique on public.offers(store,source_id,valid_from) where origin='import';
create schema cron; create table cron.job(name text,schedule text,command text);
create function cron.schedule(job_name text,schedule text,command text) returns bigint language sql as $$insert into cron.job values(job_name,schedule,command) returning 1::bigint$$;
create schema net;
create table net._http_response(id bigint, status_code int, content text, timed_out boolean, error_msg text);
create sequence net.ids;
create function net.http_get(url text,params jsonb default '{}',headers jsonb default '{}',timeout_milliseconds int default 5000) returns bigint language sql as $$select nextval('net.ids')$$;
\ir ../../supabase/migrations/20261202010000_kaufda_weekly_offers.sql
do $$ begin if (select count(*) from public.kaufda_import_queue) <> 4 then raise exception 'initial import did not queue four stores'; end if; end $$;
delete from public.kaufda_import_queue;
delete from public.offer_import_runs;
insert into public.offer_import_runs(id,store) values('00000000-0000-4000-8000-000000000001','netto');
insert into public.kaufda_import_queue(run_id,store,stage,url,brochure_id) values('00000000-0000-4000-8000-000000000001','netto','pages','https://example.com','00000000-0000-4000-8000-000000000002');
select public.kaufda_parse_listing('<script id="__NEXT_DATA__" type="application/json">' || jsonb_build_object('props',jsonb_build_object('pageProps',jsonb_build_object('pageInformation',jsonb_build_object('brochures',jsonb_build_object('viewer',jsonb_build_array(jsonb_build_object('contentId','00000000-0000-4000-8000-000000000002','validFrom',(now()-interval '1 day')::text,'validUntil',(now()+interval '1 day')::text)))))))::text || '</script>', (select q from public.kaufda_import_queue q limit 1));
do $$ begin if (select count(*) from public.kaufda_import_queue where stage='pages') <> 2 then raise exception 'listing failed'; end if; end $$;
select public.kaufda_parse_pages(jsonb_build_object('contents',jsonb_build_array(jsonb_build_object('offers',jsonb_build_array(
 jsonb_build_object('content',jsonb_build_object('id','valid','products',jsonb_build_array(jsonb_build_object('name','Milk','categoryPaths',jsonb_build_array(jsonb_build_object('id','DE-104'))) ),'deals',jsonb_build_array(jsonb_build_object('type','SALES_PRICE','currencyCode','EUR','min',1.49,'max',1.49,'conditions','[]'::jsonb)),'publicationProfiles',jsonb_build_array(jsonb_build_object('validity',jsonb_build_object('startDate',now()::text,'endDate',(now()+interval '2 days')::text))))),
 jsonb_build_object('content',jsonb_build_object('id','conditional','products',jsonb_build_array(jsonb_build_object('name','Coffee','categoryPaths',jsonb_build_array(jsonb_build_object('id','DE-104'))) ),'deals',jsonb_build_array(jsonb_build_object('type','SALES_PRICE','currencyCode','EUR','min',1,'max',1,'conditions',jsonb_build_array(jsonb_build_object('other','App only')))),'publicationProfiles',jsonb_build_array(jsonb_build_object('validity',jsonb_build_object('startDate',now()::text,'endDate',(now()+interval '2 days')::text))))),
 jsonb_build_object('content',jsonb_build_object('id','discount','products',jsonb_build_array(jsonb_build_object('name','25% Rabatt','categoryPaths',jsonb_build_array(jsonb_build_object('id','DE-104'))) ),'deals',jsonb_build_array(jsonb_build_object('type','OTHER','min',0,'max',0)),'publicationProfiles',jsonb_build_array(jsonb_build_object('validity',jsonb_build_object('startDate',now()::text,'endDate',(now()+interval '2 days')::text)))))
))))::text,(select q from public.kaufda_import_queue q limit 1));
do $$ begin if (select count(*) from public.offers)<>1 or not exists(select 1 from public.offers where source_id='valid' and price_cents=149) then raise exception 'incorrect offer filtering'; end if; end $$;
delete from public.kaufda_import_queue;
insert into public.offer_import_runs(id,store) values('00000000-0000-4000-8000-000000000003','lidl');
insert into public.kaufda_import_queue(run_id,store,stage,url) values('00000000-0000-4000-8000-000000000003','lidl','listing','https://example.com');
select public.kaufda_process_import();
insert into net._http_response select request_id,403,'',false,null from public.kaufda_import_queue where store='lidl';
select public.kaufda_process_import();
do $$ begin if not exists(select 1 from public.offer_import_runs where store='lidl' and status='failed' and error='HTTP 403') or (select count(*) from public.offers)<>1 then raise exception 'failed request damaged offers or was not recorded'; end if; end $$;
insert into public.offer_import_runs(id,store) values('00000000-0000-4000-8000-000000000004','rewe');
insert into public.kaufda_import_queue(run_id,store,stage,url) values('00000000-0000-4000-8000-000000000004','rewe','listing','https://example.com');
select public.kaufda_process_import();
insert into net._http_response select request_id,200,'<script id="__NEXT_DATA__" type="application/json">' || jsonb_build_object('props',jsonb_build_object('pageProps',jsonb_build_object('pageInformation',jsonb_build_object('brochures',jsonb_build_object('viewer',jsonb_build_array(jsonb_build_object('contentId','00000000-0000-4000-8000-000000000002','validFrom',(now()-interval '1 day')::text,'validUntil',(now()+interval '1 day')::text)))))))::text || '</script>',false,null from public.kaufda_import_queue where store='rewe' and stage='listing';
select public.kaufda_process_import();
insert into net._http_response select request_id,200,jsonb_build_object('contents',jsonb_build_array(jsonb_build_object('offers',jsonb_build_array(jsonb_build_object('content',jsonb_build_object('id','rewe-milk','products',jsonb_build_array(jsonb_build_object('name','Milk','categoryPaths',jsonb_build_array(jsonb_build_object('id','DE-104'))) ),'deals',jsonb_build_array(jsonb_build_object('type','SALES_PRICE','currencyCode','EUR','min',1.49,'max',1.49,'conditions',jsonb_build_array(jsonb_build_object('other','je')))),'publicationProfiles',jsonb_build_array(jsonb_build_object('validity',jsonb_build_object('startDate',now()::text,'endDate',(now()+interval '2 days')::text)))))))))::text,false,null from public.kaufda_import_queue where store='rewe' and stage='pages';
select public.kaufda_process_import();
do $$ begin if not exists(select 1 from public.offer_import_runs where store='rewe' and status='ok' and offer_count=1) or not exists(select 1 from public.offers where store='rewe' and price_cents=149) then raise exception 'successful import failed'; end if; end $$;

\ir ../../supabase/migrations/20261202170000_kaufda_brochure_validity.sql
do $$ begin if not exists(select 1 from public.kaufda_import_queue where store='lidl' and status='queued') then raise exception 'lidl retry missing'; end if; end $$;
do $$ begin
  begin
    insert into public.offers(store,origin,source_id,title,price_cents,valid_from,valid_to)
      values('lidl','screenshot','too-long','Milk',100,current_date,current_date+32);
    raise exception 'Screenshot duration constraint did not reject an invalid offer';
  exception when check_violation then null; end;
end $$;

-- The real photo constraint is installed by an earlier migration, outside this minimal fixture.
create table public.shopping_favorites(photo text constraint shopping_favorites_photo_check check (photo is null));
alter table public.offers add column photo text;
alter table public.offers add constraint offers_photo_is_thumbnail check (photo is null);
\ir ../../supabase/migrations/20261203120000_kaufda_product_photos.sql

do $$
declare
  url text := 'https://content-media.bonial.biz/00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-000000000002.jpg';
  single jsonb; multiple jsonb;
begin
  single := jsonb_build_object('products',jsonb_build_array(jsonb_build_object('name','Milk','images',jsonb_build_array(jsonb_build_object('url',url)))));
  multiple := jsonb_build_object('products',jsonb_build_array(single #> '{products,0}', single #> '{products,0}'));
  if public.kaufda_product_image(single) <> url then raise exception 'valid product image rejected'; end if;
  if public.kaufda_product_image(multiple) is not null then raise exception 'ambiguous product accepted'; end if;
  if public.kaufda_product_image(jsonb_set(single,'{products,0,images,0,url}',to_jsonb(url || '?variant=1'))) is not null then raise exception 'query URL accepted'; end if;
  if public.kaufda_product_image(jsonb_set(single,'{products,0,images,0,url}',to_jsonb(replace(url,'content-media.bonial.biz','evil.example')))) is not null then raise exception 'unapproved host accepted'; end if;
  if public.kaufda_product_image(jsonb_build_object('image',url,'products',jsonb_build_array(jsonb_build_object('name','Milk')))) is not null then raise exception 'brochure crop accepted'; end if;
  if public.kaufda_image_publication_allowed() then raise exception 'unconfirmed image permission enabled'; end if;
  begin
    insert into public.offers(store,origin,source_id,title,price_cents,valid_from,valid_to,photo)
      values ('rewe','import','photo-test','Milk',100,current_date,current_date,url);
    raise exception 'disabled image was published';
  exception when check_violation then null; end;
end $$;

-- Exercise the future enabled path only in this disposable test database.
begin;
create or replace function public.kaufda_image_publication_allowed() returns boolean language sql immutable as $$ select true $$;
do $$
declare
  url text := 'https://content-media.bonial.biz/00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-000000000002.jpg';
  item jsonb; payload jsonb; q public.kaufda_import_queue; s text;
begin
  foreach s in array array['lidl','rewe'] loop
    q.store := s; q.brochure_id := '00000000-0000-4000-8000-000000000002';
    item := jsonb_build_object('id','synthetic', 'products',jsonb_build_array(jsonb_build_object('name','Milk','brandName','Farm','description',jsonb_build_array(jsonb_build_object('paragraph','1 l')), 'categoryPaths',jsonb_build_array(jsonb_build_object('id','DE-104')), 'images',jsonb_build_array(jsonb_build_object('url',url)))), 'deals',jsonb_build_array(jsonb_build_object('type','SALES_PRICE','currencyCode','EUR','min',1.49,'max',1.49,'conditions','[]'::jsonb)), 'publicationProfiles',jsonb_build_array(jsonb_build_object('validity',jsonb_build_object('startDate',now()::text,'endDate',(now()+interval '2 days')::text))));
    payload := jsonb_build_object('contents',jsonb_build_array(jsonb_build_object('offers',jsonb_build_array(jsonb_build_object('content',item)))));
    perform public.kaufda_parse_pages(payload::text,q);
    if not exists(select 1 from public.offers where store=s and source_id='synthetic' and photo=url) then raise exception 'image insertion failed for %',s; end if;
    update public.offers set photo=null where store=s and source_id='synthetic';
    perform public.kaufda_parse_pages(payload::text,q);
    if not exists(select 1 from public.offers where store=s and source_id='synthetic' and photo=url) then raise exception 'safe image backfill failed for %',s; end if;
    update public.offers set photo=null, quantity_text='different variant' where store=s and source_id='synthetic';
    perform public.kaufda_parse_pages(payload::text,q);
    if exists(select 1 from public.offers where store=s and source_id='synthetic' and photo is not null) then raise exception 'different variant backfilled'; end if;
  end loop;
end $$;
rollback;
