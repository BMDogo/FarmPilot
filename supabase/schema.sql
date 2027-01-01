-- FarmPilot database schema. Run in the Supabase SQL Editor on a new project.
-- Uses authenticated ownership and farm-level tenant isolation. Never expose service_role keys in browsers.
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  created_at timestamptz not null default now()
);
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles(id, full_name)
  values(new.id, new.raw_user_meta_data ->> 'full_name')
  on conflict (id) do nothing;
  return new;
end;
$$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute procedure public.handle_new_user();

create table if not exists public.farms (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
 name text not null check(length(trim(name)) between 1 and 120),
 location text,
 operation_type text not null default 'Mixed' check(operation_type in ('Broiler','Layer','Mixed')),
 created_at timestamptz not null default now()
);
create table if not exists public.flocks (
 id uuid primary key default gen_random_uuid(),
 farm_id uuid not null references public.farms(id) on delete cascade,
 name text not null,
 type text not null check(type in ('Broiler','Layer')),
 initial_count integer not null check(initial_count >= 0),
 current_count integer not null check(current_count >= 0),
 arrival_date date not null,
 status text not null default 'Active' check(status in ('Active','Completed','Archived')),
 created_at timestamptz not null default now(),
 check(current_count <= initial_count)
);
create table if not exists public.inventory (
 id uuid primary key default gen_random_uuid(),
 farm_id uuid not null references public.farms(id) on delete cascade,
 item_name text not null,
 category text not null,
 quantity numeric(14,2) not null default 0 check(quantity >= 0),
 unit text not null,
 low_stock_level numeric(14,2) not null default 0 check(low_stock_level >= 0),
 created_at timestamptz not null default now()
);
create table if not exists public.egg_production (
 id uuid primary key default gen_random_uuid(),
 farm_id uuid not null references public.farms(id) on delete cascade,
 flock_id uuid not null references public.flocks(id) on delete restrict,
 record_date date not null,
 good_eggs integer not null default 0 check(good_eggs >= 0),
 damaged_eggs integer not null default 0 check(damaged_eggs >= 0),
 notes text,
 created_at timestamptz not null default now()
);
create table if not exists public.sales (
 id uuid primary key default gen_random_uuid(),
 farm_id uuid not null references public.farms(id) on delete cascade,
 sale_date date not null,
 product text not null,
 quantity numeric(14,2) not null check(quantity > 0),
 unit_price numeric(14,2) not null check(unit_price >= 0),
 total numeric(14,2) generated always as (quantity * unit_price) stored,
 payment_status text not null default 'Paid' check(payment_status in ('Paid','Pending','Partial')),
 notes text,
 created_at timestamptz not null default now()
);
create table if not exists public.expenses (
 id uuid primary key default gen_random_uuid(),
 farm_id uuid not null references public.farms(id) on delete cascade,
 expense_date date not null,
 category text not null,
 description text not null,
 amount numeric(14,2) not null check(amount >= 0),
 notes text,
 created_at timestamptz not null default now()
);

create index if not exists farms_owner_idx on public.farms(owner_id);
create index if not exists flocks_farm_idx on public.flocks(farm_id);
create index if not exists inventory_farm_idx on public.inventory(farm_id);
create index if not exists egg_production_farm_date_idx on public.egg_production(farm_id,record_date desc);
create index if not exists sales_farm_date_idx on public.sales(farm_id,sale_date desc);
create index if not exists expenses_farm_date_idx on public.expenses(farm_id,expense_date desc);

-- Security helper: only the owner of a farm may access its tenant data.
create or replace function public.owns_farm(target_farm_id uuid)
returns boolean language sql stable security invoker
set search_path = ''
as $$
 select exists(select 1 from public.farms f where f.id=target_farm_id and f.owner_id=(select auth.uid()));
$$;

alter table public.profiles enable row level security;
alter table public.farms enable row level security;
alter table public.flocks enable row level security;
alter table public.inventory enable row level security;
alter table public.egg_production enable row level security;
alter table public.sales enable row level security;
alter table public.expenses enable row level security;

drop policy if exists "profile read own" on public.profiles;
create policy "profile read own" on public.profiles for select to authenticated using(id=(select auth.uid()));
drop policy if exists "profile update own" on public.profiles;
create policy "profile update own" on public.profiles for update to authenticated using(id=(select auth.uid())) with check(id=(select auth.uid()));

drop policy if exists "farm owner select" on public.farms;
create policy "farm owner select" on public.farms for select to authenticated using(owner_id=(select auth.uid()));
drop policy if exists "farm owner insert" on public.farms;
create policy "farm owner insert" on public.farms for insert to authenticated with check(owner_id=(select auth.uid()));
drop policy if exists "farm owner update" on public.farms;
create policy "farm owner update" on public.farms for update to authenticated using(owner_id=(select auth.uid())) with check(owner_id=(select auth.uid()));
drop policy if exists "farm owner delete" on public.farms;
create policy "farm owner delete" on public.farms for delete to authenticated using(owner_id=(select auth.uid()));

do $$
declare t text;
begin
 foreach t in array array['flocks','inventory','egg_production','sales','expenses'] loop
   execute format('drop policy if exists %I on public.%I', t||'_tenant_select',t);
   execute format('create policy %I on public.%I for select to authenticated using (public.owns_farm(farm_id))',t||'_tenant_select',t);
   execute format('drop policy if exists %I on public.%I', t||'_tenant_insert',t);
   execute format('create policy %I on public.%I for insert to authenticated with check (public.owns_farm(farm_id))',t||'_tenant_insert',t);
   execute format('drop policy if exists %I on public.%I', t||'_tenant_update',t);
   execute format('create policy %I on public.%I for update to authenticated using (public.owns_farm(farm_id)) with check (public.owns_farm(farm_id))',t||'_tenant_update',t);
   execute format('drop policy if exists %I on public.%I', t||'_tenant_delete',t);
   execute format('create policy %I on public.%I for delete to authenticated using (public.owns_farm(farm_id))',t||'_tenant_delete',t);
 end loop;
end $$;

-- Explicit table grants for Supabase Data API roles; RLS still enforces row access.
grant usage on schema public to authenticated;
grant select,insert,update,delete on public.farms,public.flocks,public.inventory,public.egg_production,public.sales,public.expenses to authenticated;
grant select,update on public.profiles to authenticated;
