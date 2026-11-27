-- Beekey Medics — medicine catalogue managed by admins and pharmacies.
-- Holds new medicines and admin edits to the built-in ones (price, photo, hidden…).
-- Run once in Supabase → SQL Editor.

create table if not exists public.products (
  id          text primary key,
  status      text generated always as (data->>'status') stored,
  added_by    text generated always as (data->>'addedBy') stored,
  data        jsonb not null,   -- { name, brand, cat, form, pack, price, mrp, rx, image, status, shops, addedBy }
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists products_status on public.products (status);

drop trigger if exists products_touch on public.products;
create trigger products_touch before update on public.products for each row execute function public.touch_updated_at();
alter table public.products enable row level security;
-- ⚠️ TESTING POLICY (same as the other tables) — tighten when real logins are switched on.
drop policy if exists "testing: open read" on public.products;
drop policy if exists "testing: open insert" on public.products;
drop policy if exists "testing: open update" on public.products;
create policy "testing: open read" on public.products for select to anon, authenticated using (true);
create policy "testing: open insert" on public.products for insert to anon, authenticated with check (true);
create policy "testing: open update" on public.products for update to anon, authenticated using (true) with check (true);

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'products') then
    alter publication supabase_realtime add table public.products;
  end if;
end $$;
