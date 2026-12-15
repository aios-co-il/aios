-- Removes the duplicate publishing_sites row created for site-04 during the
-- PBN redeploy (AIO-648). The real site-04 row (e8f37c50…, 50 articles) points
-- at the same Vercel project; the duplicate has no articles and no other
-- references. Pinned by id, site_key and project so it matches only that row.

DO $$
DECLARE
  removed integer;
BEGIN
  DELETE FROM public.publishing_sites s
  WHERE s.id = '6daa8dbc-6437-4477-931f-512fb81af30b'
    AND s.site_key = 'vercel-prj_b2v0ZQuv2cZ75sqvRrp1bQv0Bj46'
    AND s.connection_id = 'prj_b2v0ZQuv2cZ75sqvRrp1bQv0Bj46'
    AND NOT EXISTS (
      SELECT 1 FROM public.publishing_articles a WHERE a.site_id = s.id
    );

  GET DIAGNOSTICS removed = ROW_COUNT;

  IF removed = 0 THEN
    RAISE NOTICE 'duplicate site-04 row not found or has articles; nothing removed';
  END IF;
END
$$;
