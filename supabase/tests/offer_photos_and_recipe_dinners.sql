\set ON_ERROR_STOP on
-- Run after offer_photos_and_recipe_dinners in the disposable offers database.
do $$
declare run uuid;
begin
  insert into public.offer_import_runs(store) values ('kaufland') returning id into run;
  perform public.offers_parse_kaufland(
    '{"component":"OfferTemplate","props":{"offerData":{"cycles":[{"categories":[{"main":true,"displayName":"Molkereiprodukte, Fette","offers":[{"offerId":"photo-test-k","title":"Testmarke","subtitle":"Gouda","price":"2.00","unit":"je 200-g-Packg.","salesFrom":"2026-11-27","salesTo":"2026-11-28","listImage":"https://kaufland.media.schwarz/is/image/schwarz/abc123","listImageRenditions":{"150":"YWJj"}}]}]}]}}}</script>',
    run
  );
  if (select photo from public.offers where source_id = 'photo-test-k') is distinct from
    'https://kaufland.media.schwarz/is/image/schwarz/abc123?YWJj'
    then raise exception 'TEST FAILED: Kaufland thumbnail reference'; end if;

  insert into public.offer_import_runs(store) values ('aldi_sued') returning id into run;
  perform public.offers_parse_aldi_page(
    '<div id="product-tile-12345"><img class="base-image" srcset="set" src="https://dm.emea.cms.aldi.cx/is/image/aldiprodeu/product/jpg/scaleWidth/232/abc/Gouda" alt="Gouda"><div class="product-tile__name"><p>Gouda</p></div><div class="base-price__regular"><span>2,00 €</span></div></div>',
    run, '2026-11-27', 'Markenartikel', 'https://www.aldi-sued.de/angebote'
  );
  if (select photo from public.offers where store = 'aldi_sued' and source_id = '12345') is distinct from
    'https://dm.emea.cms.aldi.cx/is/image/aldiprodeu/product/jpg/scaleWidth/232/abc/Gouda'
    then raise exception 'TEST FAILED: ALDI thumbnail reference'; end if;
end $$;
insert into auth.users(id) values ('60000000-0000-4000-8000-000000000021'), ('60000000-0000-4000-8000-000000000022');
set role authenticated;
select set_config('request.jwt.claim.sub', '60000000-0000-4000-8000-000000000021', false);
select public.create_household();
insert into public.folder_entries(household_id, kind, title) values
  (public.current_household(), 'recipe', 'Gouda Toast'),
  (public.current_household(), 'recipe', 'Gouda Auflauf');
select set_config('offer_test.recipe', id::text, false) from public.folder_entries where title = 'Gouda Toast';
select set_config('offer_test.other', id::text, false) from public.folder_entries where title = 'Gouda Auflauf';
insert into public.offers(store, household_id, title, price_cents, valid_from, valid_to, photo)
  values ('lidl', public.current_household(), 'Private Gouda', 150, '2026-11-27', '2026-11-29', 'data:image/jpeg;base64,abcd');
select public.add_offer_recipe_dinner(current_setting('offer_test.recipe')::uuid, '2026-11-30', 0::smallint);
do $$ begin
  begin
    perform public.add_offer_recipe_dinner(current_setting('offer_test.other')::uuid, '2026-11-30', 0::smallint);
    raise exception 'TEST FAILED: existing dinner was replaced';
  exception when unique_violation then null; end;
  if not exists (select 1 from public.meal_plan_items where title = 'Gouda Toast' and week_start = '2026-11-30' and day_index = 0)
    then raise exception 'TEST FAILED: dinner missing'; end if;
end $$;
select set_config('request.jwt.claim.sub', '60000000-0000-4000-8000-000000000022', false);
select public.create_household();
do $$ begin
  if exists (select 1 from public.offers where title = 'Private Gouda')
    then raise exception 'TEST FAILED: private photo visible in another household'; end if;
  begin
    perform public.add_offer_recipe_dinner(current_setting('offer_test.recipe')::uuid, '2026-11-30', 0::smallint);
    raise exception 'TEST FAILED: recipe from another household planned';
  exception when raise_exception then
    if sqlerrm <> 'Recipe is not in this home' then raise; end if;
  end;
end $$;
reset role;
