-- Signature fields: reject values that do not fit their field type on submit.
-- src/lib/signatureFieldValidation.ts mirrors these rules for signer feedback.

-- True when a filled value fits its field type; types without a rule accept any text.
CREATE OR REPLACE FUNCTION public.signature_field_value_is_valid(_type text, _value text)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
SET search_path TO 'public'
AS $$
  SELECT CASE _type
    WHEN 'id_number' THEN _value ~ '^[0-9]{5,9}$'
    WHEN 'number' THEN _value ~ '^[0-9]+$'
    WHEN 'phone' THEN regexp_replace(_value, '[[:space:]().-]', '', 'g') ~ '^\+?[0-9]{9,15}$'
    WHEN 'email' THEN _value ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]{2,}$'
    WHEN 'first_name' THEN _value !~ '[0-9]'
    WHEN 'last_name' THEN _value !~ '[0-9]'
    WHEN 'full_name' THEN _value !~ '[0-9]'
    ELSE true
  END;
$$;

-- Same as the baseline definition, plus the field type check after the length check.
CREATE OR REPLACE FUNCTION public.submit_signature_by_token(
  _token uuid,
  _signature_data text,
  _ip text DEFAULT NULL::text,
  _field_values jsonb DEFAULT '{}'::jsonb
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_rec public.signature_recipients%ROWTYPE;
  v_doc public.signature_documents%ROWTYPE;
  v_document_id uuid;
  v_field jsonb;
  v_value text;
  v_values jsonb := '{}'::jsonb;
  v_new_status text;
  v_stamp boolean := false;
  v_stamp_name text;
  v_stamp_id text;
BEGIN
  IF _token IS NULL OR NOT public.signature_png_is_valid(_signature_data) THEN
    RAISE EXCEPTION 'invalid_signature';
  END IF;
  IF _field_values IS NULL OR jsonb_typeof(_field_values) <> 'object' OR octet_length(_field_values::text) > 10000000 THEN
    RAISE EXCEPTION 'invalid_field_values';
  END IF;
  SELECT document_id INTO v_document_id FROM public.signature_recipients WHERE sign_token = _token;
  IF v_document_id IS NULL THEN RAISE EXCEPTION 'not_found_or_already_signed'; END IF;
  -- Always lock the document first, serializing concurrent signers and cancellation.
  SELECT * INTO v_doc FROM public.signature_documents WHERE id = v_document_id FOR UPDATE;
  SELECT * INTO v_rec FROM public.signature_recipients WHERE sign_token = _token FOR UPDATE;
  IF v_rec.status <> 'pending' THEN RAISE EXCEPTION 'not_found_or_already_signed'; END IF;
  IF v_doc.id IS NULL OR v_rec.tenant_id <> v_doc.tenant_id OR v_doc.is_template
    OR v_doc.status NOT IN ('pending','partially_signed')
    OR EXISTS (SELECT 1 FROM public.signature_recipients WHERE document_id = v_doc.id AND status = 'declined')
    THEN RAISE EXCEPTION 'document_not_signable'; END IF;

  FOR v_field IN SELECT value FROM jsonb_array_elements(COALESCE(v_doc.document_fields, '[]'::jsonb)) LOOP
    IF COALESCE((v_field->>'recipient_index')::int, 0) <> GREATEST(0, v_rec.sign_order - 1) THEN CONTINUE; END IF;
    v_value := NULLIF(btrim(_field_values->>(v_field->>'id')), '');
    IF COALESCE((v_field->>'required')::boolean, false) AND v_value IS NULL THEN
      RAISE EXCEPTION 'missing_required_field';
    END IF;
    IF v_value IS NULL THEN CONTINUE; END IF;
    IF jsonb_typeof(_field_values->(v_field->>'id')) <> 'string' THEN RAISE EXCEPTION 'invalid_field_values'; END IF;
    IF v_field->>'type' IN ('signature','signature_stamp') THEN
      IF NOT public.signature_png_is_valid(v_value) THEN RAISE EXCEPTION 'invalid_signature'; END IF;
      IF v_field->>'type' = 'signature_stamp' THEN v_stamp := true; END IF;
    ELSIF length(v_value) > 10000 THEN RAISE EXCEPTION 'invalid_field_values';
    ELSIF NOT public.signature_field_value_is_valid(v_field->>'type', v_value) THEN
      RAISE EXCEPTION 'invalid_field_value';
    END IF;
    IF v_field->>'type' = 'company_name' THEN v_stamp_name := COALESCE(v_stamp_name, v_value); END IF;
    IF v_field->>'type' = 'id_number' THEN v_stamp_id := COALESCE(v_stamp_id, v_value); END IF;
    v_values := v_values || jsonb_build_object(v_field->>'id', v_value);
  END LOOP;
  IF v_stamp THEN
    v_stamp_name := COALESCE(v_stamp_name, NULLIF(btrim(_field_values->>'__stamp_name'), ''), NULLIF(btrim(v_doc.business_stamp_name), ''));
    v_stamp_id := COALESCE(v_stamp_id, NULLIF(btrim(_field_values->>'__stamp_company_id'), ''), NULLIF(btrim(v_doc.business_stamp_company_id), ''));
    IF v_stamp_name IS NULL OR v_stamp_id IS NULL THEN RAISE EXCEPTION 'missing_stamp_details'; END IF;
    IF length(v_stamp_name) > 200 OR length(v_stamp_id) > 64 THEN RAISE EXCEPTION 'invalid_field_values'; END IF;
    v_values := v_values || jsonb_build_object('__stamp_name', v_stamp_name, '__stamp_company_id', v_stamp_id);
  END IF;

  UPDATE public.signature_recipients SET status = 'signed', signature_data = _signature_data,
    field_values = v_values, signed_at = now(), ip_address = COALESCE(_ip, ip_address)
  WHERE id = v_rec.id;
  PERFORM public.log_signature_event(v_doc.id, v_rec.id, 'signed', _ip,
    jsonb_build_object('email', v_rec.email, 'name', v_rec.name, 'field_values', v_values));
  SELECT CASE WHEN bool_and(status = 'signed') THEN 'completed' ELSE 'partially_signed' END INTO v_new_status
  FROM public.signature_recipients WHERE document_id = v_doc.id;
  UPDATE public.signature_documents SET status = v_new_status,
    completed_at = CASE WHEN v_new_status = 'completed' THEN now() ELSE NULL END, updated_at = now()
  WHERE id = v_doc.id;
  RETURN jsonb_build_object('ok', true, 'document_id', v_doc.id, 'document_status', v_new_status, 'tenant_id', v_doc.tenant_id);
END;
$$;

REVOKE ALL ON FUNCTION public.submit_signature_by_token(uuid, text, text, jsonb) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.submit_signature_by_token(uuid, text, text, jsonb) TO service_role;
