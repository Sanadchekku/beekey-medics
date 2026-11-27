-- Beekey Medics — banners (admin-managed sliders) and partner payouts.
-- Run this once in Supabase → SQL Editor after the first migration.

create table if not exists public.banners (
  id          text primary key,
  page        text generated always as (data->>'page') stored,
  status      text generated always as (data->>'status') stored,
  data        jsonb not null,                -- { page, title, text, cta, link, image, tone, status, order }
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists banners_page on public.banners (page, status);

create table if not exists public.payouts (
  id          text primary key,
  partner_id  text generated always as (data->>'partnerId') stored,
  data        jsonb not null,                -- { partnerId, role, amount, ref, at }
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists payouts_partner on public.payouts (partner_id);

do $$
declare t text;
begin
  foreach t in array array['banners','payouts'] loop
    execute format('drop trigger if exists %I_touch on public.%I', t, t);
    execute format('create trigger %I_touch before update on public.%I for each row execute function public.touch_updated_at()', t, t);
    execute format('alter table public.%I enable row level security', t);
    -- ⚠️ TESTING POLICY (same as the other tables) — tighten when real logins are switched on.
    execute format('drop policy if exists "testing: open read" on public.%I', t);
    execute format('drop policy if exists "testing: open insert" on public.%I', t);
    execute format('drop policy if exists "testing: open update" on public.%I', t);
    execute format('create policy "testing: open read" on public.%I for select to anon, authenticated using (true)', t);
    execute format('create policy "testing: open insert" on public.%I for insert to anon, authenticated with check (true)', t);
    execute format('create policy "testing: open update" on public.%I for update to anon, authenticated using (true) with check (true)', t);
  end loop;
end $$;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'banners') then
    alter publication supabase_realtime add table public.banners, public.payouts;
  end if;
end $$;
