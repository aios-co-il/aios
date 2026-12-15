-- Field type validation on submit, with synthetic documents only; every write rolls back.
BEGIN;
CREATE TEMP TABLE signature_validation_results (test text, passed boolean) ON COMMIT DROP;

INSERT INTO signature_validation_results VALUES
  ('id number rejects letters', NOT public.signature_field_value_is_valid('id_number', '51abc1234')),
  ('id number accepts nine digits', public.signature_field_value_is_valid('id_number', '515123456')),
  ('number rejects dashes', NOT public.signature_field_value_is_valid('number', '12-34')),
  ('email rejects ABC', NOT public.signature_field_value_is_valid('email', 'ABC')),
  ('email accepts an address', public.signature_field_value_is_valid('email', 'info@example.co.il')),
  ('phone accepts separators', public.signature_field_value_is_valid('phone', '04-871 1626')),
  ('phone accepts international', public.signature_field_value_is_valid('phone', '+972 54-123-4567')),
  ('phone rejects letters', NOT public.signature_field_value_is_valid('phone', 'abcdefghij')),
  ('name rejects digits', NOT public.signature_field_value_is_valid('full_name', 'QA 2')),
  ('text accepts anything', public.signature_field_value_is_valid('text', 'ABC 123'));

DO $test$
DECLARE
  tenant uuid; creator uuid; doc uuid; token1 uuid;
  png text := 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAGQAAAAoCAYAAAAIeF9DAAABaklEQVR4nO2a2w4CIQxEV///n/XJmBAo0E4vkDkvJuoC7TDtLvo8hBBCCGn5NK9H8MpegBM9EY6I9Z29gECOcMoRu2aTlcSXjTvCIdm1vJf8sm7x3inRtbyd7yV85r0WFZ4Oid6Fs/mOcIqXIFKgUUnoCTASpYwwHpZdDQ45t1SqVq9Zvc4VtENGQVYsFxXXBBVktuO8dp/GHdJ3U0VBCbJq//Y9a/CI5JXqKwhBrLUYGbjWhWXKqlUQjRio0mUpVSPSRbEIYnEGunQhSRUF2dStO3QnaA93zMYL6StaQRAJ0e7EyAfLcLdoBKnQhNFj7I7vJsquIB5Ptzv9xLtUjQgTZUeQyKOGSk3+R0hfWRXEWwzN2VPGuZN7X1kRJMoZUumq5ph2rbB8zATJPhEdCZF+Kvv81wBdizRYlhiaH5quYeSQTGdcnfAZPUGyy5Q03/Vi9QRxa1jERoU7m+y/EBFCCCGEEELI9XwB8rdKLSjw0x0AAAAASUVORK5CYII=';
  fields jsonb; result jsonb; message text;
BEGIN
  creator := gen_random_uuid();
  INSERT INTO auth.users (id, email) VALUES (creator, 'qa-signature-validation-' || creator || '@example.invalid');
  INSERT INTO public.tenants (name, slug)
    VALUES ('QA ROLLBACK signature validation', 'qa-signature-validation-' || gen_random_uuid()) RETURNING id INTO tenant;
  fields := '[{"id":"company_id","type":"id_number","required":true,"recipient_index":0,"position":{"page":1}},
    {"id":"mail","type":"email","required":false,"recipient_index":0,"position":{"page":1}},
    {"id":"sig","type":"signature","required":true,"recipient_index":0,"position":{"page":1}}]'::jsonb;
  INSERT INTO public.signature_documents (tenant_id,created_by,title,content,status,document_fields)
    VALUES (tenant,creator,'QA ROLLBACK signature validation','Synthetic QA only','pending',fields) RETURNING id INTO doc;
  INSERT INTO public.signature_recipients (document_id,tenant_id,name,email,sign_order)
    VALUES (doc,tenant,'QA Signer','qa@example.invalid',1) RETURNING sign_token INTO token1;

  BEGIN
    PERFORM public.submit_signature_by_token(token1,png,NULL,jsonb_build_object('company_id','51abc','sig',png));
    RAISE EXCEPTION 'Expected rejection';
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS message = MESSAGE_TEXT;
    INSERT INTO signature_validation_results VALUES ('letters in id number rejected on submit',message='invalid_field_value');
  END;

  BEGIN
    PERFORM public.submit_signature_by_token(token1,png,NULL,jsonb_build_object('company_id','515123456','mail','ABC','sig',png));
    RAISE EXCEPTION 'Expected rejection';
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS message = MESSAGE_TEXT;
    INSERT INTO signature_validation_results VALUES ('invalid optional email rejected on submit',message='invalid_field_value');
  END;

  result := public.submit_signature_by_token(token1,png,NULL,jsonb_build_object('company_id','515123456','sig',png));
  INSERT INTO signature_validation_results VALUES ('valid values sign the document',result->>'document_status'='completed');
END;
$test$;

INSERT INTO signature_validation_results SELECT 'submit stays closed to anon',
  NOT has_function_privilege('anon','public.submit_signature_by_token(uuid,text,text,jsonb)','EXECUTE');

DO $$ BEGIN IF EXISTS(SELECT 1 FROM signature_validation_results WHERE passed IS NOT TRUE) THEN
  RAISE EXCEPTION 'Signature validation regression failed: %', (SELECT jsonb_agg(to_jsonb(r)) FROM signature_validation_results r WHERE passed IS NOT TRUE);
END IF; END $$;
SELECT * FROM signature_validation_results;
ROLLBACK;
