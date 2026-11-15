create table if not exists keepalive (
  id integer primary key,
  pinged_at timestamptz not null default now()
);

alter table keepalive enable row level security;

drop policy if exists "anon full access" on keepalive;
create policy "anon full access" on keepalive for all to anon using (true) with check (true);

insert into keepalive (id) values (1) on conflict (id) do nothing;
