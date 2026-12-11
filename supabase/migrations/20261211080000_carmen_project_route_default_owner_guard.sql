-- One sender, one default project (aios#1736): an owner's active default may not list a phone
-- that another owner's active default in the same org lists too. The router would then send that
-- phone's unnamed messages to neither (focus.ts defaultTarget), so the save is refused instead.
-- SECURITY DEFINER because RLS hides other owners' routes from the caller; a trigger function
-- cannot be called directly. It runs AFTER the row is written, so RLS has already refused a
-- write the caller may not make (no probing other orgs), and a per-org advisory lock makes two
-- concurrent saves check one after the other, each with a fresh snapshot.
CREATE OR REPLACE FUNCTION public.carmen_project_route_guard_default_phones()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('carmen_project_route_default:' || NEW.tenant_id::text, 0));
  IF EXISTS (
    SELECT 1
      FROM public.carmen_project_routes r,
           unnest(r.allowed_phones) AS theirs(phone),
           unnest(NEW.allowed_phones) AS ours(phone)
     WHERE r.tenant_id = NEW.tenant_id
       AND r.owner_user_id <> NEW.owner_user_id
       AND r.is_default
       AND r.active
       AND length(regexp_replace(ours.phone, '\D', '', 'g')) >= 9
       AND right(regexp_replace(theirs.phone, '\D', '', 'g'), 9)
         = right(regexp_replace(ours.phone, '\D', '', 'g'), 9)
  ) THEN
    RAISE EXCEPTION 'ברירת מחדל: מספר טלפון במסלול הזה כבר מוגדר בברירת המחדל של בעלים אחר בארגון'
      USING ERRCODE = 'unique_violation';
  END IF;
  RETURN NULL;
END;
$$;

COMMENT ON FUNCTION public.carmen_project_route_guard_default_phones() IS
  'Refuses an active default route whose phone another owner''s active default lists (aios#1736).';

REVOKE EXECUTE ON FUNCTION public.carmen_project_route_guard_default_phones() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS carmen_project_route_guard_default_phones ON public.carmen_project_routes;
CREATE TRIGGER carmen_project_route_guard_default_phones
  AFTER INSERT OR UPDATE OF is_default, active, allowed_phones, tenant_id, owner_user_id
  ON public.carmen_project_routes
  FOR EACH ROW
  WHEN (NEW.is_default AND NEW.active)
  EXECUTE FUNCTION public.carmen_project_route_guard_default_phones();
