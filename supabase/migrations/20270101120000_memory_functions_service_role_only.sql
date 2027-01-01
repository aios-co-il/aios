-- Three memory helpers are called only by edge functions with the service role
-- (run-ai-agent, carmen-tools-mcp, carmen-memory-consolidate), so only service_role may
-- execute them. No app, SQL function or cron job calls them as a signed-in user.
-- Grants only: no data changes and no triggers fire. Safe to re-run.
-- Rollback: GRANT EXECUTE on the same signature to the role that needs it.

REVOKE ALL ON FUNCTION public.kb_match_pointers(uuid, public.vector, text, integer, integer)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.kb_match_pointers(uuid, public.vector, text, integer, integer)
  TO service_role;

REVOKE ALL ON FUNCTION public.match_agent_memory(uuid, public.vector, integer)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.match_agent_memory(uuid, public.vector, integer)
  TO service_role;

REVOKE ALL ON FUNCTION public.carmen_memory_decay_episodes(double precision)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.carmen_memory_decay_episodes(double precision)
  TO service_role;
