-- University Brawl: open games list and win/loss table.
-- Paste all of this into the Supabase SQL Editor once, and press Run.

create table if not exists rooms (
  code  text primary key check (code ~ '^[A-Z]{4}$'),
  host  text not null check (char_length(host) between 1 and 16),
  cls   text not null default '' check (char_length(cls) <= 16),
  seen  timestamptz not null default now()
);

create table if not exists results (
  id      bigserial primary key,
  at      timestamptz not null default now(),
  winner  text not null check (char_length(winner) between 1 and 16),
  loser   text not null check (char_length(loser) between 1 and 16),
  wcls    text not null default '' check (char_length(wcls) <= 16),
  lcls    text not null default '' check (char_length(lcls) <= 16),
  arena   text not null default '' check (char_length(arena) <= 8)
);

alter table rooms enable row level security;
alter table results enable row level security;

-- Anyone with the game page may list, open, refresh and close rooms, and record and read results.
-- Nobody can change or delete a recorded result.
drop policy if exists rooms_read on rooms;     create policy rooms_read   on rooms   for select to anon using (true);
drop policy if exists rooms_add on rooms;      create policy rooms_add    on rooms   for insert to anon with check (true);
drop policy if exists rooms_touch on rooms;    create policy rooms_touch  on rooms   for update to anon using (true) with check (true);
drop policy if exists rooms_close on rooms;    create policy rooms_close  on rooms   for delete to anon using (true);
drop policy if exists results_read on results; create policy results_read on results for select to anon using (true);
drop policy if exists results_add on results;  create policy results_add  on results for insert to anon with check (at > now() - interval '1 minute');

grant select, insert, update, delete on rooms to anon;
grant select, insert on results to anon;
grant usage on sequence results_id_seq to anon;

create or replace view leaderboard with (security_invoker = true) as
  select name, sum(w)::int as wins, sum(l)::int as losses
  from (select winner as name, 1 as w, 0 as l from results
        union all
        select loser as name, 0 as w, 1 as l from results) t
  group by name
  order by wins desc, losses asc
  limit 20;
grant select on leaderboard to anon;
