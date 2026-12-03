-- WA Gateway schema checks: no access for anon/authenticated, media bucket, updatedAt trigger, cascades.
-- Uses synthetic rows only and rolls back every write.
BEGIN;
CREATE TEMP TABLE wa_gateway_qa_results (test text, passed boolean) ON COMMIT DROP;

-- anon and authenticated have no access to the schema or its tables.
INSERT INTO wa_gateway_qa_results
SELECT 'anon and authenticated have no schema usage',
  NOT has_schema_privilege('anon', 'wa_gateway', 'USAGE')
  AND NOT has_schema_privilege('authenticated', 'wa_gateway', 'USAGE');

INSERT INTO wa_gateway_qa_results
SELECT 'anon and authenticated have no table privileges',
  NOT EXISTS (
    SELECT 1
    FROM pg_tables t
    CROSS JOIN (VALUES ('anon'), ('authenticated')) r(role_name)
    CROSS JOIN (VALUES ('SELECT'), ('INSERT'), ('UPDATE'), ('DELETE')) p(priv)
    WHERE t.schemaname = 'wa_gateway'
      AND has_table_privilege(r.role_name, format('wa_gateway.%I', t.tablename), p.priv)
  );

INSERT INTO wa_gateway_qa_results
SELECT 'row level security is on for every table',
  NOT EXISTS (
    SELECT 1 FROM pg_tables WHERE schemaname = 'wa_gateway' AND NOT rowsecurity
  );

INSERT INTO wa_gateway_qa_results
SELECT 'service role can use the schema',
  has_schema_privilege('service_role', 'wa_gateway', 'USAGE')
  AND has_table_privilege('service_role', 'wa_gateway.instances', 'SELECT')
  AND has_table_privilege('service_role', 'wa_gateway.instances', 'INSERT')
  AND has_table_privilege('service_role', 'wa_gateway.instances', 'UPDATE')
  AND has_table_privilege('service_role', 'wa_gateway.instances', 'DELETE');

INSERT INTO wa_gateway_qa_results
SELECT 'media bucket exists and is public-read',
  EXISTS (SELECT 1 FROM storage.buckets WHERE id = 'wa-gateway-media' AND public);

INSERT INTO wa_gateway_qa_results
SELECT 'no storage policy lets anon or authenticated write to the media bucket',
  NOT EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects'
      AND (qual ILIKE '%wa-gateway-media%' OR with_check ILIKE '%wa-gateway-media%')
  );

DO $test$
DECLARE
  owner_id integer;
  before_update timestamptz;
  after_update timestamptz;
  remaining integer;
BEGIN
  INSERT INTO wa_gateway.users ("openId", "name")
    VALUES ('qa-wa-gateway-' || gen_random_uuid(), 'QA ROLLBACK wa_gateway')
    RETURNING "id" INTO owner_id;

  INSERT INTO wa_gateway.instances ("id", "userId", "name", "apiKey", "updatedAt")
    VALUES ('qa-instance-0001', owner_id, 'QA instance', 'qa-key-' || gen_random_uuid(), now() - interval '1 day')
    RETURNING "updatedAt" INTO before_update;

  INSERT INTO wa_gateway.message_queue ("instanceId", "to", "expiresAt")
    VALUES ('qa-instance-0001', '972500000000', now() + interval '1 hour');

  -- updatedAt moves forward on update.
  UPDATE wa_gateway.instances SET "status" = 'CONNECTED' WHERE "id" = 'qa-instance-0001'
    RETURNING "updatedAt" INTO after_update;

  INSERT INTO wa_gateway_qa_results VALUES ('updatedAt is refreshed on update', after_update > before_update);

  -- Deleting a user removes their numbers and the numbers' queue.
  DELETE FROM wa_gateway.users WHERE "id" = owner_id;

  SELECT count(*) INTO remaining FROM wa_gateway.message_queue WHERE "instanceId" = 'qa-instance-0001';

  INSERT INTO wa_gateway_qa_results VALUES ('user delete cascades to numbers and queue', remaining = 0);
END;
$test$;

DO $$ BEGIN IF EXISTS (SELECT 1 FROM wa_gateway_qa_results WHERE NOT passed) THEN
  RAISE EXCEPTION 'wa_gateway schema regression failed: %',
    (SELECT jsonb_agg(to_jsonb(r)) FROM wa_gateway_qa_results r WHERE NOT passed);
END IF; END $$;

SELECT * FROM wa_gateway_qa_results;
ROLLBACK;
