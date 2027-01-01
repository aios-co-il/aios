-- The campaigner merge functions run for the service role only. invite-user is the one caller of
-- merge_assigned_campaigner_duplicate, with the service role; nothing calls
-- merge_duplicate_campaigner_pair, which does nothing and returns NULL.
-- Grants only: no data changes and no triggers fire. Safe to re-run.
-- Rollback: GRANT EXECUTE on the same signature to the role that needs it.

REVOKE ALL ON FUNCTION public.merge_assigned_campaigner_duplicate(uuid, uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.merge_assigned_campaigner_duplicate(uuid, uuid)
  TO service_role;

REVOKE ALL ON FUNCTION public.merge_duplicate_campaigner_pair(uuid, uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.merge_duplicate_campaigner_pair(uuid, uuid)
  TO service_role;
