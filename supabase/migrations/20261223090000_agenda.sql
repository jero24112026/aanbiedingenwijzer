-- Het weekmenu in de agenda van de gebruiker, via een geheime link (functie "agenda").
-- Alleen wat in de agenda komt: per dag de naam van het gerecht, en de etenstijd.
-- Ontkoppelen verwijdert de rij; een nieuwe koppeling krijgt een nieuwe link.

create table public.agenda (
  user_id uuid primary key references auth.users on delete cascade,
  token text unique not null default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '') check (token ~ '^[0-9a-f]{64}$'),
  tijd text not null check (tijd ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  dagen jsonb not null check (jsonb_typeof(dagen) = 'array' and length(dagen::text) < 10000),
  bijgewerkt timestamptz not null
);

alter table public.agenda enable row level security;

create policy "eigen agenda lezen" on public.agenda
  for select using (auth.uid() = user_id);
create policy "eigen agenda koppelen" on public.agenda
  for insert with check (auth.uid() = user_id);
create policy "eigen agenda bijwerken" on public.agenda
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "eigen agenda ontkoppelen" on public.agenda
  for delete using (auth.uid() = user_id);

-- Nieuwe Supabase-projecten geven sinds 30 oktober 2026 geen toegang meer uit zichzelf.
-- De regels hierboven en in de eerdere bestanden bepalen welke rijen iemand ziet.
revoke all on public.agenda from anon, authenticated;
grant select, delete on public.agenda to authenticated;
grant insert (user_id, tijd, dagen, bijgewerkt), update (user_id, tijd, dagen, bijgewerkt) on public.agenda to authenticated; -- de link kiest de server
grant select on public.functies to authenticated;
grant select, insert, update, delete on public.lijstjes, public.instellingen to authenticated;
grant select, insert, update, delete on public.klanten, public.functies, public.agenda to service_role;
