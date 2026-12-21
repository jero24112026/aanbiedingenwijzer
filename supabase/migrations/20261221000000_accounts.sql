-- Accounts en pakketten voor de Aanbiedingenwijzer.
-- Alleen wat nodig is: welke Stripe-klant bij een gebruiker hoort, welke functies hij heeft,
-- en (alleen met de functie lijst_sync en als de gebruiker dat aanzet) zijn lijstje.
-- Verwijdert iemand zijn account, dan gaat alles mee (on delete cascade).

create table public.klanten (
  user_id uuid primary key references auth.users on delete cascade,
  stripe_klant text unique not null,
  aangemaakt timestamptz not null default now()
);

create table public.functies (
  user_id uuid not null references auth.users on delete cascade,
  functie text not null,
  primary key (user_id, functie)
);

create table public.lijstjes (
  user_id uuid primary key references auth.users on delete cascade,
  data jsonb not null,
  bijgewerkt timestamptz not null
);

alter table public.klanten enable row level security;
alter table public.functies enable row level security;
alter table public.lijstjes enable row level security;

-- klanten: geen regels, dus alleen de serverfuncties (service role) kunnen erbij.

create policy "eigen functies lezen" on public.functies
  for select using (auth.uid() = user_id);

create policy "eigen lijstje lezen" on public.lijstjes
  for select using (auth.uid() = user_id);

create policy "eigen lijstje opslaan" on public.lijstjes
  for insert with check (
    auth.uid() = user_id
    and exists (select 1 from public.functies f where f.user_id = auth.uid() and f.functie = 'lijst_sync')
  );

create policy "eigen lijstje bijwerken" on public.lijstjes
  for update using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and exists (select 1 from public.functies f where f.user_id = auth.uid() and f.functie = 'lijst_sync')
  );

create policy "eigen lijstje verwijderen" on public.lijstjes
  for delete using (auth.uid() = user_id);
