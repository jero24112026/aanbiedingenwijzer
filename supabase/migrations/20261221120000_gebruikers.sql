-- Gebruikersoverzicht voor de eigenaar en instellingen per gebruiker.
-- Alles hangt aan auth.users en gaat dus mee als iemand zijn account verwijdert (on delete cascade).

create table public.profielen (
  user_id uuid primary key references auth.users on delete cascade,
  email text,
  provider text,
  aangemaakt timestamptz not null default now()
);

create table public.instellingen (
  user_id uuid primary key references auth.users on delete cascade,
  data jsonb not null,
  bijgewerkt timestamptz not null
);

alter table public.profielen enable row level security;
alter table public.instellingen enable row level security;

-- profielen: geen regels voor gebruikers; de eigenaar kijkt in het Supabase-dashboard.

create policy "eigen instellingen lezen" on public.instellingen
  for select using (auth.uid() = user_id);
create policy "eigen instellingen opslaan" on public.instellingen
  for insert with check (auth.uid() = user_id);
create policy "eigen instellingen bijwerken" on public.instellingen
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "eigen instellingen verwijderen" on public.instellingen
  for delete using (auth.uid() = user_id);

-- Bij elke nieuwe gebruiker (Google of Apple) automatisch een profiel.
create function public.nieuw_profiel() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profielen (user_id, email, provider)
  values (new.id, new.email, new.raw_app_meta_data ->> 'provider');
  return new;
end $$;

create trigger nieuw_profiel after insert on auth.users
  for each row execute function public.nieuw_profiel();

-- Bestaande gebruikers meenemen.
insert into public.profielen (user_id, email, provider)
select id, email, raw_app_meta_data ->> 'provider' from auth.users
on conflict do nothing;

-- Het overzicht voor de eigenaar: Supabase → Table Editor → gebruikers.
create view public.gebruikers as
select p.email, p.provider, p.aangemaakt, u.last_sign_in_at as laatst_ingelogd,
       i.data ->> 'town' as woonplaats, i.data as instellingen,
       (select count(*) from public.functies f where f.user_id = p.user_id) as functies
from public.profielen p
join auth.users u on u.id = p.user_id
left join public.instellingen i on i.user_id = p.user_id
order by p.aangemaakt desc;

revoke all on public.gebruikers, public.profielen from anon, authenticated;
