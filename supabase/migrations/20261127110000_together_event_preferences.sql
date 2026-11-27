begin;

create table together_private.date_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  household_id uuid not null references public.households(id) on delete cascade,
  topics text[] not null check (topics <@ array['music','nightlife','stage','art','food','markets','making','outdoors']::text[]),
  favorite_tags text[] not null check (cardinality(favorite_tags) <= 20),
  excluded_tags text[] not null check (cardinality(excluded_tags) <= 20),
  budget_eur integer check (budget_eur between 0 and 10000)
);
revoke all on together_private.date_preferences from public, anon, authenticated, service_role;

-- Browser access is limited to the current member's settings.
create function public.together_date_preferences(settings jsonb default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  target uuid := public.current_household();
  new_topics text[];
  new_favorites text[];
  new_exclusions text[];
  new_budget integer;
  result jsonb;
begin
  if actor is null or target is null then raise exception 'Household required'; end if;
  if settings is not null then
    perform 1 from public.households where id = target for update;
    if not exists (select 1 from public.household_members m where m.user_id = actor and m.household_id = target) then
      raise exception 'Household required';
    end if;
    select input.topics, input.favorite_tags, input.excluded_tags, input.budget_eur
    into new_topics, new_favorites, new_exclusions, new_budget
    from jsonb_to_record(settings) as input(topics text[], favorite_tags text[], excluded_tags text[], budget_eur integer);
    if coalesce(cardinality(new_topics), 9) > 8 or exists (
      select 1 from unnest(new_topics || new_favorites || new_exclusions) as tags(tag)
      where tag is null or length(btrim(tag)) not between 1 and 40
    ) then raise exception 'Invalid interests'; end if;
    insert into together_private.date_preferences(user_id, household_id, topics, favorite_tags, excluded_tags, budget_eur)
    values (actor, target, new_topics, new_favorites, new_exclusions, new_budget)
    on conflict (user_id) do update set household_id = excluded.household_id, topics = excluded.topics,
      favorite_tags = excluded.favorite_tags, excluded_tags = excluded.excluded_tags, budget_eur = excluded.budget_eur;
  end if;

  select to_jsonb(p) - 'user_id' - 'household_id' into result
  from together_private.date_preferences p
  where p.user_id = actor and p.household_id = target;
  return result;
end $$;

-- Return a pair as a unit, without member names or user IDs.
create function public.together_date_curation_profiles(target uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select case when count(*) = 2 then jsonb_agg(to_jsonb(p) - 'user_id' - 'household_id') else '[]'::jsonb end
  from public.household_members m
  join together_private.date_preferences p on p.user_id = m.user_id and p.household_id = m.household_id
  where m.household_id = target
$$;
revoke all on function public.together_date_preferences(jsonb) from public, anon, service_role;
grant execute on function public.together_date_preferences(jsonb) to authenticated;
revoke all on function public.together_date_curation_profiles(uuid) from public, anon, authenticated;
grant execute on function public.together_date_curation_profiles(uuid) to service_role;

commit;
