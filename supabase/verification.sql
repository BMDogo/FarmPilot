-- Run after schema.sql. Confirm RLS is enabled for every application table.
select schemaname, tablename, rowsecurity
from pg_tables
where schemaname='public'
and tablename in ('profiles','farms','flocks','inventory','egg_production','sales','expenses')
order by tablename;

-- Confirm policies exist.
select tablename, policyname, roles, cmd
from pg_policies
where schemaname='public'
order by tablename, policyname;

-- Inspect tenant data counts (run as an administrator in SQL editor).
select 'farms' as table_name,count(*) from public.farms
union all select 'flocks',count(*) from public.flocks
union all select 'inventory',count(*) from public.inventory
union all select 'egg_production',count(*) from public.egg_production
union all select 'sales',count(*) from public.sales
union all select 'expenses',count(*) from public.expenses;
