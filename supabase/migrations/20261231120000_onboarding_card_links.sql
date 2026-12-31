-- The onboarding chat saves every link a visitor sends in the card's own links (David, 31.12).
-- onboarding_add_card_links appends them to folder_links of one client or lead of the org, in one
-- statement, so a link a person adds on the card at the same moment is not lost. Links already on
-- the card stay as they are, and a link that differs only in http/https, www or a last slash
-- counts as already there. When nothing is new the row is not touched.
--
-- Only the service role may call it; the onboarding-chat function passes the org and the card
-- from the link's own row. No table, policy or trigger changes.
CREATE OR REPLACE FUNCTION public.onboarding_add_card_links(
  p_tenant_id uuid,
  p_client_id uuid DEFAULT NULL,
  p_lead_id uuid DEFAULT NULL,
  p_links jsonb DEFAULT '[]'::jsonb
) RETURNS void
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF p_tenant_id IS NULL OR (p_client_id IS NULL) = (p_lead_id IS NULL) THEN
    RAISE EXCEPTION 'onboarding_add_card_links: an org and exactly one card are required'
      USING ERRCODE = 'invalid_parameter_value';
  END IF;

  IF p_client_id IS NOT NULL THEN
    UPDATE public.clients AS c
    SET folder_links = public.onboarding_merged_links(c.folder_links, p_links)
    WHERE c.tenant_id = p_tenant_id
      AND c.id = p_client_id
      AND public.onboarding_merged_links(c.folder_links, p_links) IS DISTINCT FROM c.folder_links;
  ELSE
    UPDATE public.leads AS l
    SET folder_links = public.onboarding_merged_links(l.folder_links, p_links)
    WHERE l.tenant_id = p_tenant_id
      AND l.id = p_lead_id
      AND public.onboarding_merged_links(l.folder_links, p_links) IS DISTINCT FROM l.folder_links;
  END IF;
END;
$$;

-- The card's links followed by the new ones it lacks, each once and in the order given. A card
-- value that is not a list is returned unchanged.
CREATE OR REPLACE FUNCTION public.onboarding_merged_links(p_card jsonb, p_new jsonb)
RETURNS jsonb
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $$
  WITH added AS (
    SELECT n.link, n.position,
      pg_catalog.regexp_replace(n.link ->> 'url', '^https?://(www\.)?|/+$', '', 'gi') AS address
    FROM pg_catalog.jsonb_array_elements(p_new) WITH ORDINALITY AS n (link, position)
  ),
  missing AS (
    SELECT DISTINCT ON (a.address) a.link, a.position
    FROM added AS a
    WHERE a.address <> ''
      AND NOT EXISTS (
        SELECT 1
        FROM pg_catalog.jsonb_array_elements(
          CASE WHEN pg_catalog.jsonb_typeof(p_card) = 'array' THEN p_card ELSE '[]'::jsonb END
        ) AS e (link)
        WHERE pg_catalog.regexp_replace(e.link ->> 'url', '^https?://(www\.)?|/+$', '', 'gi') = a.address
      )
    ORDER BY a.address, a.position
  )
  SELECT CASE
    WHEN p_card IS NOT NULL AND pg_catalog.jsonb_typeof(p_card) <> 'array' THEN p_card
    ELSE coalesce(p_card, '[]'::jsonb)
      || coalesce((SELECT pg_catalog.jsonb_agg(m.link ORDER BY m.position) FROM missing AS m), '[]'::jsonb)
  END
$$;

REVOKE ALL ON FUNCTION public.onboarding_add_card_links(uuid, uuid, uuid, jsonb)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.onboarding_add_card_links(uuid, uuid, uuid, jsonb) TO service_role;
REVOKE ALL ON FUNCTION public.onboarding_merged_links(jsonb, jsonb)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.onboarding_merged_links(jsonb, jsonb) TO service_role;
