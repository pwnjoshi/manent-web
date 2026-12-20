-- manent
create table public.manent_spaces (id uuid primary key, revision integer not null, body jsonb not null, people text[] not null, codes text[] not null);
alter table public.manent_spaces enable row level security;
revoke all on public.manent_spaces from public, anon, authenticated;
grant select,insert,update on public.manent_spaces to service_role;
create policy server_access on public.manent_spaces for all to service_role using (revision >= 0) with check (revision >= 0);

