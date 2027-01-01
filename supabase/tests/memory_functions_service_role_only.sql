-- The memory helpers the edge functions call (20270101120000_memory_functions_service_role_only, 20270101130000_carmen_memory_gate)
-- run for service_role only: anon and a signed-in user are refused, and service_role still can.
BEGIN;
DO $test$
DECLARE
  v_fn regprocedure;
BEGIN
  FOREACH v_fn IN ARRAY ARRAY[
    'public.kb_match_pointers(uuid, public.vector, text[], uuid[], uuid, text, integer, integer)',
    'public.match_agent_memory(uuid, uuid, public.vector, text[], uuid[], uuid, integer)',
    'public.carmen_memory_decay_episodes(double precision)'
  ]::regprocedure[] LOOP
    IF has_function_privilege('anon', v_fn, 'EXECUTE')
       OR has_function_privilege('authenticated', v_fn, 'EXECUTE') THEN
      RAISE EXCEPTION '% must be service role only', v_fn;
    END IF;
    IF NOT has_function_privilege('service_role', v_fn, 'EXECUTE') THEN
      RAISE EXCEPTION 'service_role must be able to execute %', v_fn;
    END IF;
  END LOOP;
END;
$test$;
ROLLBACK;
