begin;

-- Curated public information, imported for a specific household by a trusted operator.
create table together_private.date_events (
  household_id uuid not null references public.households(id) on delete cascade,
  id uuid not null default gen_random_uuid(),
  occurrence_key text not null check (length(occurrence_key) between 1 and 400),
  title text not null check (length(title) between 1 and 180),
  category text not null check (length(category) between 1 and 80),
  starts_at timestamptz not null,
  closes_at timestamptz check (closes_at > starts_at),
  city text not null check (length(city) between 1 and 120),
  venue text not null check (length(venue) between 1 and 160),
  price text check (length(price) <= 100),
  description text not null check (length(description) <= 400),
  source_url text not null check (source_url ~ '^https://' and length(source_url) <= 2048),
  image_url text check (image_url ~ '^https://' and length(image_url) <= 2048),
  rank integer not null check (rank > 0),
  primary key (household_id, id),
  unique (household_id, occurrence_key)
);
create table together_private.date_round_cards (
  household_id uuid not null,
  event_id uuid not null,
  round_number bigint not null,
  position integer not null check (position between 1 and 8),
  primary key (household_id, event_id),
  unique (household_id, round_number, position),
  foreign key (household_id, event_id) references together_private.date_events(household_id, id) on delete cascade
);
create table together_private.date_votes (
  household_id uuid not null,
  event_id uuid not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  yes boolean not null,
  primary key (household_id, event_id, user_id),
  foreign key (household_id, event_id) references together_private.date_round_cards(household_id, event_id) on delete cascade
);
create index date_votes_user on together_private.date_votes(user_id);
revoke all on together_private.date_events, together_private.date_round_cards, together_private.date_votes from public, anon, authenticated, service_role;

-- An atomic, retry-safe import. Existing round cards are frozen.
create function public.import_together_events(target uuid, events jsonb) returns integer
language plpgsql security definer set search_path = '' as $$
begin
  if events is null or jsonb_typeof(events) <> 'array' or jsonb_array_length(events) not between 1 and 100 then
    raise exception 'Expected 1 to 100 events';
  end if;
  perform 1 from public.households where id = target for update;
  if not found then raise exception 'Household not found'; end if;
  insert into together_private.date_events as e
    (household_id, occurrence_key, title, category, starts_at, closes_at, city, venue, price, description, source_url, image_url, rank)
  select target, input.occurrence_key, input.title, input.category, input.starts_at, input.closes_at, input.city, input.venue,
    input.price, input.description, input.source_url, input.image_url, input.rank
  from jsonb_to_recordset(events) as input(occurrence_key text, title text, category text, starts_at timestamptz, closes_at timestamptz,
    city text, venue text, price text, description text, source_url text, image_url text, rank integer)
  on conflict (household_id, occurrence_key) do update
    set title = excluded.title, category = excluded.category, starts_at = excluded.starts_at, closes_at = excluded.closes_at,
      city = excluded.city, venue = excluded.venue, price = excluded.price, description = excluded.description,
      source_url = excluded.source_url, image_url = excluded.image_url, rank = excluded.rank
    where not exists (select 1 from together_private.date_round_cards c where c.household_id = target and c.event_id = e.id);
  return jsonb_array_length(events);
end $$;

-- This is the only browser entry point. It never returns another member's individual votes.
create function public.together_event_round(vote_event uuid default null, vote_yes boolean default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  target uuid := public.current_household();
  now_at timestamptz;
  next_week timestamptz;
  round_id bigint;
  next_card jsonb;
  match_list jsonb;
  round_size integer;
  next_position integer;
  partner_pending boolean;
begin
  if actor is null or target is null then raise exception 'Household required'; end if;
  perform 1 from public.households where id = target for update;
  if not exists (select 1 from public.household_members m where m.user_id = actor and m.household_id = target) then
    raise exception 'Household required';
  end if;
  if (vote_event is null) <> (vote_yes is null) then raise exception 'Incomplete vote'; end if;

  now_at := clock_timestamp();
  next_week := (date_trunc('week', now_at at time zone 'Europe/Berlin') + interval '1 week') at time zone 'Europe/Berlin';
  select coalesce(max(c.round_number), 0) into round_id from together_private.date_round_cards c where c.household_id = target;

  -- Accept only the caller's first pending card. A stale submission returns the current state.
  if vote_event is not null and vote_event = (
    select c.event_id from together_private.date_round_cards c
    join together_private.date_events e on (e.household_id, e.id) = (c.household_id, c.event_id)
    where c.household_id = target and c.round_number = round_id and coalesce(e.closes_at, e.starts_at) > now_at
      and not exists (select 1 from together_private.date_votes v where (v.household_id, v.event_id, v.user_id) = (target, c.event_id, actor))
    order by c.position limit 1
  ) then
    insert into together_private.date_votes(household_id, event_id, user_id, yes) values (target, vote_event, actor, vote_yes);
  end if;

  if not exists (
    select 1 from together_private.date_round_cards c
    join together_private.date_events e on (e.household_id, e.id) = (c.household_id, c.event_id)
    where c.household_id = target and c.round_number = round_id and coalesce(e.closes_at, e.starts_at) > now_at
  ) or ((select count(*) from public.household_members where household_id = target) = 2 and not exists (
    select 1 from together_private.date_round_cards c
    join together_private.date_events e on (e.household_id, e.id) = (c.household_id, c.event_id)
    join public.household_members m on m.household_id = c.household_id
    where c.household_id = target and c.round_number = round_id and coalesce(e.closes_at, e.starts_at) > now_at
      and not exists (select 1 from together_private.date_votes v where (v.household_id, v.event_id, v.user_id) = (target, c.event_id, m.user_id))
  )) then
    round_id := round_id + 1;
    insert into together_private.date_round_cards(household_id, event_id, round_number, position)
    select target, available.id, round_id, (row_number() over (order by available.rank, available.starts_at, available.id))::integer
    from (
      select e.id, e.rank, e.starts_at from together_private.date_events e
      where e.household_id = target and e.starts_at < next_week and coalesce(e.closes_at, e.starts_at) > now_at
        and not exists (select 1 from together_private.date_round_cards c where (c.household_id, c.event_id) = (target, e.id))
      order by e.rank, e.starts_at, e.id limit 8
    ) available;
  end if;

  select to_jsonb(e) - 'household_id' - 'occurrence_key' - 'rank' || jsonb_build_object('started', false), c.position
  into next_card, next_position
  from together_private.date_round_cards c
  join together_private.date_events e on (e.household_id, e.id) = (c.household_id, c.event_id)
  where c.household_id = target and c.round_number = round_id and coalesce(e.closes_at, e.starts_at) > now_at
    and not exists (select 1 from together_private.date_votes v where (v.household_id, v.event_id, v.user_id) = (target, c.event_id, actor))
  order by c.position limit 1;

  select count(*) into round_size from together_private.date_round_cards c where c.household_id = target and c.round_number = round_id;
  partner_pending := next_card is null and round_size > 0;
  select coalesce(jsonb_agg(to_jsonb(e) - 'household_id' - 'occurrence_key' - 'rank' ||
    jsonb_build_object('started', coalesce(e.closes_at, e.starts_at) <= now_at) order by e.starts_at desc), '[]'::jsonb)
  into match_list
  from together_private.date_events e
  where e.household_id = target and e.starts_at > now_at - interval '30 days'
    and (select count(*) from together_private.date_votes v
      join public.household_members m on (m.household_id, m.user_id) = (v.household_id, v.user_id)
      where (v.household_id, v.event_id) = (target, e.id) and v.yes) = 2;
  return jsonb_build_object('card', next_card, 'position', coalesce(next_position, 0), 'total', round_size, 'waiting', partner_pending, 'matches', match_list);
end $$;

revoke all on function public.import_together_events(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.import_together_events(uuid, jsonb) to service_role;
revoke all on function public.together_event_round(uuid, boolean) from public, anon, service_role;
grant execute on function public.together_event_round(uuid, boolean) to authenticated;

commit;
