-- Pulse connection acknowledgements (20261207090000_pulse_connection_acknowledgements): an
-- owner marks their own org's client fine and reads and removes that mark; an owner of
-- another org reads, adds and removes nothing for that client; a member cannot mark in the
-- name of someone else; one mark per org, client and kind; an unknown kind is refused.
-- Synthetic users and tenants inside one transaction that is rolled back.
BEGIN;

-- Signs in as the user; the caller then switches to the authenticated role.
CREATE FUNCTION pg_temp.qa_sign_in(p_user uuid)
RETURNS void
LANGUAGE sql
AS $fn$
  SELECT set_config('request.jwt.claims',
    json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
$fn$;

-- The number of marks the user reads when signed in.
CREATE FUNCTION pg_temp.qa_visible_to(p_user uuid)
RETURNS integer
LANGUAGE plpgsql
AS $fn$
DECLARE
  v_rows integer;
BEGIN
  PERFORM pg_temp.qa_sign_in(p_user);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO v_rows FROM public.pulse_connection_acknowledgements;
  RESET ROLE;
  RETURN v_rows;
END
$fn$;

-- True when the signed-in user's insert of this mark is accepted.
CREATE FUNCTION pg_temp.qa_marks(
  p_user uuid,
  p_tenant uuid,
  p_client uuid,
  p_kind text,
  p_by uuid
)
RETURNS boolean
LANGUAGE plpgsql
AS $fn$
BEGIN
  PERFORM pg_temp.qa_sign_in(p_user);
  SET LOCAL ROLE authenticated;
  INSERT INTO public.pulse_connection_acknowledgements (tenant_id, client_id, kind, acknowledged_by)
  VALUES (p_tenant, p_client, p_kind, p_by);
  RESET ROLE;
  RETURN true;
EXCEPTION WHEN insufficient_privilege OR check_violation OR unique_violation THEN
  RESET ROLE;
  RETURN false;
END
$fn$;

-- The number of marks the user's unfiltered DELETE removes when signed in.
CREATE FUNCTION pg_temp.qa_deleted_by(p_user uuid)
RETURNS integer
LANGUAGE plpgsql
AS $fn$
DECLARE
  v_rows integer;
BEGIN
  PERFORM pg_temp.qa_sign_in(p_user);
  SET LOCAL ROLE authenticated;
  DELETE FROM public.pulse_connection_acknowledgements;
  GET DIAGNOSTICS v_rows = ROW_COUNT;
  RESET ROLE;
  RETURN v_rows;
END
$fn$;

DO $test$
DECLARE
  v_tag text := replace(gen_random_uuid()::text, '-', '');
  v_owner uuid := gen_random_uuid();
  v_outsider uuid := gen_random_uuid();
  v_own uuid := gen_random_uuid();
  v_other uuid := gen_random_uuid();
  v_agency uuid := gen_random_uuid();
  v_client uuid := gen_random_uuid();
BEGIN
  INSERT INTO auth.users (id, email)
  SELECT u, 'qa-pulse-ack-' || u || '@example.invalid'
  FROM unnest(ARRAY[v_owner, v_outsider]) AS u;
  INSERT INTO public.tenants (id, name, slug) VALUES
    (v_own, 'QA ROLLBACK own', 'qa-ack-own-' || v_tag),
    (v_other, 'QA ROLLBACK other', 'qa-ack-other-' || v_tag);
  INSERT INTO public.tenant_users (tenant_id, user_id, role) VALUES
    (v_own, v_owner, 'owner'),
    (v_other, v_outsider, 'owner');
  INSERT INTO public.agencies (id, tenant_id, name) VALUES (v_agency, v_own, 'QA agency');
  INSERT INTO public.clients (id, tenant_id, agency_id, name)
  VALUES (v_client, v_own, v_agency, 'QA client');

  -- The owner marks their org's client fine, once per kind.
  IF NOT pg_temp.qa_marks(v_owner, v_own, v_client, 'no_table', v_owner) THEN
    RAISE EXCEPTION 'pulse acks: the owner could not mark their own client';
  END IF;
  IF pg_temp.qa_marks(v_owner, v_own, v_client, 'no_table', v_owner) THEN
    RAISE EXCEPTION 'pulse acks: the same client and kind was marked twice';
  END IF;
  IF pg_temp.qa_marks(v_owner, v_own, v_client, 'campaign_exception', v_owner) THEN
    RAISE EXCEPTION 'pulse acks: an unknown kind was accepted';
  END IF;
  IF pg_temp.qa_marks(v_owner, v_own, v_client, 'stale_sync', v_outsider) THEN
    RAISE EXCEPTION 'pulse acks: a mark was recorded in someone else''s name';
  END IF;

  -- Another org's owner sees, adds and removes nothing for that client.
  IF pg_temp.qa_marks(v_outsider, v_other, v_client, 'table_off', v_outsider) THEN
    RAISE EXCEPTION 'pulse acks: another org marked a client it cannot access';
  END IF;
  IF pg_temp.qa_marks(v_outsider, v_own, v_client, 'table_off', v_outsider) THEN
    RAISE EXCEPTION 'pulse acks: a non-member marked in another org';
  END IF;
  IF pg_temp.qa_visible_to(v_outsider) <> 0 THEN
    RAISE EXCEPTION 'pulse acks: another org read the mark';
  END IF;
  IF pg_temp.qa_deleted_by(v_outsider) <> 0 THEN
    RAISE EXCEPTION 'pulse acks: another org removed the mark';
  END IF;

  -- The owner reads and removes their mark.
  IF pg_temp.qa_visible_to(v_owner) <> 1 THEN
    RAISE EXCEPTION 'pulse acks: the owner does not read their one mark';
  END IF;
  IF pg_temp.qa_deleted_by(v_owner) <> 1 THEN
    RAISE EXCEPTION 'pulse acks: the owner could not remove their mark';
  END IF;
END
$test$;

ROLLBACK;
