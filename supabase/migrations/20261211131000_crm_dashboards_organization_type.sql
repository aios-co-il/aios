-- Organization dashboards (#1886): the create dialog offers a tenant-wide
-- "organization" dashboard (no agency, no client), and DashboardView already
-- renders it, but crm_dashboards_type_check still allows only client and
-- agency, so every create failed with 23514. RLS already lets a tenant member
-- insert and read a dashboard with no client in their own tenant.
--
-- Locks: the ADD CHECK scans crm_dashboards (a few dozen rows) under ACCESS
-- EXCLUSIVE; every existing row is client or agency, so it validates.
alter table public.crm_dashboards
  drop constraint if exists crm_dashboards_type_check;

alter table public.crm_dashboards
  add constraint crm_dashboards_type_check
  check (dashboard_type = any (array['client', 'agency', 'organization']));
