-- private_media
create table public.manent_media (
 space uuid not null references public.manent_spaces(id) on delete cascade,
 meeting uuid not null,
 part integer not null check(part between 0 and 127),
 payload text not null check(length(payload)<=524288),
 primary key(space,meeting,part)
);
alter table public.manent_media enable row level security;
revoke all on public.manent_media from public, anon, authenticated;
grant select,insert,delete on public.manent_media to service_role;
create policy server_media on public.manent_media for all to service_role using (part>=0) with check(part>=0);

