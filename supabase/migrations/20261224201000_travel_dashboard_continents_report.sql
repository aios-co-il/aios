-- The client's request (24.12) for one travel client's dashboard only: its
-- combined continents view lists Google and Facebook campaigns of the same
-- destination together, and Morocco counts under Europe. Other settings stay
-- as they are, and an environment without the dashboard is left unchanged.
UPDATE public.crm_dashboards
SET settings = COALESCE(settings, '{}'::jsonb) || jsonb_build_object(
  'continents_report',
  '{"group_by_destination": true, "moved_destinations": {"מרוקו": "europe"}}'::jsonb
)
WHERE id = '18266a5c-6b02-484c-9b68-ffd25be4fc00'
  AND tenant_id = '2dcdaac6-41bf-42cc-86bf-9a0b4b2e6019';
