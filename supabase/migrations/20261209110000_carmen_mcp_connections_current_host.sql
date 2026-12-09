-- Carmen's MCP connections still named the hosts of projects retired by the move to Frankfurt:
-- the old Production (zvoijyneresvkadpprel: carmen-admin-mcp, Grok, Manus, Cursor, Claude) and
-- the old AIOS Staging (mzjsuvatrzhciojmbbbm: collaboration-mcp). Her calls through them read
-- and wrote the retired databases. Repoint each to the same function on this project's public
-- API domain (vault public_api_url: api.aios.co.il / api-staging.aios.co.il), keeping the path
-- and state. Rollback: the old URL is the old host above plus the unchanged path.
DO $$
DECLARE
  v_base text;
BEGIN
  SELECT rtrim(decrypted_secret, '/') INTO v_base
  FROM vault.decrypted_secrets
  WHERE name = 'public_api_url';
  IF v_base IS NULL THEN
    RAISE NOTICE 'vault has no public_api_url; MCP connection URLs left as they are';
    RETURN;
  END IF;

  UPDATE public.agent_mcp_connections
  SET url = v_base || substring(url FROM '/functions/v1/.*$'),
      updated_at = now()
  WHERE id IN (
      'cf673237-0f89-4a1a-a8c5-2c00936c0fde', -- Claude (disabled)
      '5c6a37d2-2394-4364-be99-883a326f72cd', -- Cursor
      '64ce6fdc-dd23-45f3-ab5b-a12db3a7e509', -- carmen-admin-mcp
      '48148a4f-a658-4aba-aec0-cbddc5207731', -- collaboration-mcp
      '7c0b07dd-4403-48c3-948c-f9581e3654f8', -- Grok
      '4eee9aab-0e2b-4b4c-9ed3-f392db1ff2fa'  -- Manus
    )
    AND url ~ '^https://(zvoijyneresvkadpprel|mzjsuvatrzhciojmbbbm)\.supabase\.co/functions/v1/';
END $$;
