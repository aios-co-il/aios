-- A parked message is queued once when its route moves while project-reply-watchdog is taking it
-- (20261229110000_carmen_project_redeliver_once). The race needs two sessions, so a dblink
-- connection plays the watchdog. It commits the synthetic rows, which this one can then see, and
-- deletes them again; everything done here is rolled back.
BEGIN;
CREATE EXTENSION IF NOT EXISTS dblink WITH SCHEMA extensions;

DO $test$
DECLARE
  v_admin uuid := gen_random_uuid();
  v_tenant uuid := gen_random_uuid();
  v_route uuid := gen_random_uuid();
  v_conversation uuid := gen_random_uuid();
  v_taken uuid := gen_random_uuid();
  v_free uuid := gen_random_uuid();
  v_prompts text[];
  v_blocked boolean := false;
BEGIN
  -- The local database's own address asks for the password, which dblink requires.
  PERFORM extensions.dblink_connect('watchdog', format(
    'host=%s port=%s dbname=%s user=postgres password=postgres',
    host(inet_server_addr()), inet_server_port(), current_database()));

  PERFORM extensions.dblink_exec('watchdog', format($sql$
    INSERT INTO auth.users (id, email) VALUES (%1$L, 'qa-redeliver-%1$s@example.invalid');
    INSERT INTO public.tenants (id, name, slug) VALUES (%2$L, 'QA redeliver once', 'qa-ro-%2$s');
    INSERT INTO public.ai_conversations (id, tenant_id, user_id) VALUES (%4$L, %2$L, %1$L);
    INSERT INTO public.carmen_project_routes
      (id, tenant_id, owner_user_id, trigger_word, label, cloud_session_id)
    VALUES (%3$L, %2$L, %1$L, 'QA', 'QA', 'session_qaBefore');
    INSERT INTO public.carmen_project_requests
      (id, tenant_id, route_id, user_id, conversation_id, channel, status, parked_prompt)
    VALUES (%5$L, %2$L, %3$L, %1$L, %4$L, 'app', 'parked', 'taken'),
           (%6$L, %2$L, %3$L, %1$L, %4$L, 'app', 'parked', 'free');
  $sql$, v_admin, v_tenant, v_route, v_conversation, v_taken, v_free));

  -- The watchdog has taken one message and not committed yet.
  PERFORM extensions.dblink_exec('watchdog', 'BEGIN');
  PERFORM extensions.dblink_exec('watchdog', format(
    'UPDATE public.carmen_project_requests SET status = ''sent'' WHERE id = %L', v_taken));

  -- The route moves. The block always ends in an error, which undoes the move and its locks.
  BEGIN
    SET LOCAL lock_timeout = '2s';
    UPDATE public.carmen_project_routes SET cloud_session_id = 'session_qaAfter'
    WHERE id = v_route;
    SELECT array_agg(prompt) INTO v_prompts FROM public.claude_session_messages
    WHERE tenant_id = v_tenant;
    RAISE EXCEPTION USING errcode = 'QA001';
  EXCEPTION
    WHEN lock_not_available THEN v_blocked := true;
    WHEN SQLSTATE 'QA001' THEN NULL;
  END;

  PERFORM extensions.dblink_exec('watchdog', 'ROLLBACK');
  PERFORM extensions.dblink_exec('watchdog', format($sql$
    DELETE FROM public.tenants WHERE id = %L;
    DELETE FROM auth.users WHERE id = %L;
  $sql$, v_tenant, v_admin));
  PERFORM extensions.dblink_disconnect('watchdog');

  IF v_blocked THEN
    RAISE EXCEPTION 'moving a route must skip a message the watchdog holds, not wait for it';
  END IF;
  IF v_prompts IS DISTINCT FROM ARRAY['free'] THEN
    RAISE EXCEPTION 'only the message nobody took must be queued, queued %', v_prompts;
  END IF;
END;
$test$;

ROLLBACK;
