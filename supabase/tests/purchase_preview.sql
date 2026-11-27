\set ON_ERROR_STOP on
-- Run in a disposable database after the applicable migrations.
insert into auth.users(id) values
  ('60000000-0000-4000-8000-000000000011'),
  ('60000000-0000-4000-8000-000000000012');
set role authenticated;
select set_config('request.jwt.claim.sub', '60000000-0000-4000-8000-000000000011', false);
select public.create_household();
select public.save_purchase_preview('[{"name":"Gouda","notes":"Keep this note","plan":{"group":"Milchprodukte","need":null,"packs":[]}}]');
select id as item from public.shopping_items where name = 'Gouda' \gset
select set_config('purchase.item', :'item', false);
do $$
begin
  begin
    perform public.save_purchase_preview(jsonb_build_array(
      '{"name":"Apfel","plan":{"group":"Obst","need":null,"packs":[]}}'::jsonb,
      jsonb_build_object('existingId', current_setting('purchase.item'), 'name', 'Gouda',
        'existingNotes', 'Stale notes', 'plan', '{"group":"Milchprodukte","need":null,"packs":[]}'::jsonb)));
    raise exception 'TEST FAILED: stale preview accepted';
  exception when raise_exception then
    if sqlerrm <> 'Recipe shopping list changed' then raise; end if;
  end;
  if exists (select 1 from public.shopping_items where name = 'Apfel') then raise exception 'TEST FAILED: partial insert'; end if;
  perform public.save_purchase_preview(jsonb_build_array(
    jsonb_build_object('existingId', current_setting('purchase.item'), 'name', 'Gouda',
      'existingNotes', 'Keep this note', 'existingPlan', '{"group":"Milchprodukte","need":null,"packs":[]}'::jsonb,
      'plan', '{"group":"Milchprodukte","need":{"value":200,"unit":"g"},"packs":[]}'::jsonb)));
  if not exists (select 1 from public.shopping_items where notes = 'Keep this note' and purchase_plan->'need'->>'value' = '200')
    then raise exception 'TEST FAILED: lost note or need'; end if;
end $$;
select set_config('request.jwt.claim.sub', '60000000-0000-4000-8000-000000000012', false);
select public.create_household();
do $$
begin
  begin
    perform public.save_purchase_preview(jsonb_build_array(
      jsonb_build_object('existingId', current_setting('purchase.item'), 'name', 'Gouda',
        'existingNotes', 'Keep this note', 'plan', '{"group":"Milchprodukte","need":null,"packs":[]}'::jsonb)));
    raise exception 'TEST FAILED: foreign update accepted';
  exception when raise_exception then
    if sqlerrm <> 'Recipe shopping list changed' then raise; end if;
  end;
  if exists (select 1 from public.shopping_items where id = current_setting('purchase.item')::uuid)
    then raise exception 'TEST FAILED: foreign read'; end if;
end $$;
reset role;
insert into public.offers(store, origin, source_id, title, category, price_cents, valid_from, valid_to)
values ('kaufland', 'import', 'purchase-test-food', 'Apfel', 'Obst, Gemüse, Pflanzen', 100, current_date, current_date),
       ('kaufland', 'import', 'purchase-test-decoration', 'Adventsgesteck', 'Obst, Gemüse, Pflanzen', 100, current_date, current_date);
do $$ begin
  if (select array_agg(title) from public.offers where source_id like 'purchase-test-%') is distinct from array['Apfel']
    then raise exception 'TEST FAILED: new import contains nonfood'; end if;
end $$;
