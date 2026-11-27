begin;

-- Public event facts only. This catalogue never holds preferences, votes or account identifiers.
create table together_private.public_date_events (
  occurrence_key text primary key check (length(occurrence_key) between 1 and 400),
  title text not null check (length(title) between 1 and 180),
  category text not null check (category in ('music','nightlife','stage','art','food','markets','making','outdoors')),
  starts_at timestamptz not null,
  closes_at timestamptz check (closes_at > starts_at),
  city text not null check (length(city) between 1 and 120),
  venue text not null check (length(venue) between 1 and 160),
  price text check (length(price) <= 100),
  description text not null check (length(description) <= 400),
  source_url text not null check (source_url ~ '^https://' and length(source_url) <= 2048),
  image_url text check (image_url ~ '^https://' and length(image_url) <= 2048),
  rank integer not null check (rank > 0)
);
revoke all on together_private.public_date_events from public, anon, authenticated, service_role;

alter function public.together_event_round(uuid, boolean) set schema together_private;
revoke all on function together_private.together_event_round(uuid, boolean) from public, anon, authenticated, service_role;

create function public.together_event_round(vote_event uuid default null, vote_yes boolean default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  target uuid := public.current_household();
  now_at timestamptz;
  week_start timestamptz;
  week_end timestamptz;
begin
  if actor is null or target is null then raise exception 'Household required'; end if;
  perform 1 from public.households where id = target for update;
  if not exists (select 1 from public.household_members m where m.household_id = target and m.user_id = actor) then
    raise exception 'Household required';
  end if;
  if (vote_event is null) <> (vote_yes is null) then raise exception 'Incomplete vote'; end if;

  now_at := clock_timestamp();
  week_start := date_trunc('week', now_at at time zone 'Europe/Berlin') at time zone 'Europe/Berlin';
  week_end := (date_trunc('week', now_at at time zone 'Europe/Berlin') + interval '1 week') at time zone 'Europe/Berlin';
  -- A curated household import wins. A spent public pool stays spent for this week.
  if vote_event is null and not exists (
    select 1 from together_private.date_events e
    where e.household_id = target and e.starts_at < week_end
      and coalesce(e.closes_at, e.starts_at) >= week_start
  ) then
    insert into together_private.date_events
      (household_id, occurrence_key, title, category, starts_at, closes_at, city, venue, price, description, source_url, image_url, rank)
    select target, e.occurrence_key, e.title, e.category, e.starts_at, e.closes_at, e.city, e.venue, e.price,
      e.description, e.source_url, e.image_url, e.rank
    from together_private.public_date_events e
    where e.starts_at < week_end and coalesce(e.closes_at, e.starts_at) > now_at
    order by e.rank, e.starts_at, e.occurrence_key limit 100
    on conflict (household_id, occurrence_key) do nothing;
  end if;

  return together_private.together_event_round(vote_event, vote_yes);
end $$;

revoke all on function public.together_event_round(uuid, boolean) from public, anon, service_role;
grant execute on function public.together_event_round(uuid, boolean) to authenticated;

commit;
