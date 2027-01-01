-- Carmen's memories and WhatsApp sessions are all kept, and each reader gets the
-- ones their permissions open.
--
-- What changes:
-- 1. Every row of the five tables says who it is for: `audience`, with the client
--    (`client_id`) or the person (`owner_user_id`) it belongs to. A trigger fills
--    them from what writers already store, so no writer can skip it and a row is
--    never refused for lacking a client or a person.
-- 2. One function, carmen_memory_gate, decides what a reader gets. The policies
--    below use it, and so do the server's own reads.
-- 3. What each member may read is prepared ahead, and a change to their access
--    makes the prepared answer stale at once.
-- 4. Client access is user_can_access_client, as everywhere else.
--
-- Two memories in the same tables: a person's private one, and the clients' one.
-- What is not clearly about a client is private.
--
-- Audiences:
--   everyone    members of the organization: written for it, or opened by its person
--   client      whoever may open the client
--   owner       one person's private memory: theirs alone
--   unassigned  private, but whose is not recorded: no member reads it
-- A super admin reads every row, as before.

ALTER TABLE public.carmen_memory_pointers
  ADD COLUMN client_id uuid REFERENCES public.clients(id) ON DELETE SET NULL,
  ADD COLUMN owner_user_id uuid,
  ADD COLUMN audience text NOT NULL DEFAULT 'derive';
ALTER TABLE public.carmen_memory_episodes
  ADD COLUMN client_id uuid REFERENCES public.clients(id) ON DELETE SET NULL,
  ADD COLUMN owner_user_id uuid,
  ADD COLUMN audience text NOT NULL DEFAULT 'derive';
ALTER TABLE public.agent_memory
  ADD COLUMN client_id uuid REFERENCES public.clients(id) ON DELETE SET NULL,
  ADD COLUMN owner_user_id uuid,
  ADD COLUMN audience text NOT NULL DEFAULT 'derive';
ALTER TABLE public.ai_memory
  ADD COLUMN client_id uuid REFERENCES public.clients(id) ON DELETE SET NULL,
  ADD COLUMN owner_user_id uuid,
  ADD COLUMN audience text NOT NULL DEFAULT 'derive';
ALTER TABLE public.carmen_whatsapp_sessions
  ADD COLUMN client_id uuid REFERENCES public.clients(id) ON DELETE SET NULL,
  ADD COLUMN owner_user_id uuid,
  ADD COLUMN audience text NOT NULL DEFAULT 'derive';

CREATE INDEX idx_cmp_client ON public.carmen_memory_pointers (client_id) WHERE client_id IS NOT NULL;
CREATE INDEX idx_cme_client ON public.carmen_memory_episodes (client_id) WHERE client_id IS NOT NULL;
CREATE INDEX idx_am_client ON public.agent_memory (client_id) WHERE client_id IS NOT NULL;
CREATE INDEX idx_carmen_sessions_client ON public.carmen_whatsapp_sessions (client_id) WHERE client_id IS NOT NULL;
CREATE INDEX idx_carmen_sessions_conversation ON public.carmen_whatsapp_sessions (ai_conversation_id)
  WHERE ai_conversation_id IS NOT NULL;

-- The uuid written in a text, or null when it is not one.
CREATE OR REPLACE FUNCTION public.carmen_memory_uuid(_text text)
RETURNS uuid
LANGUAGE sql
IMMUTABLE
SET search_path TO ''
AS $function$
  SELECT CASE WHEN pg_input_is_valid(_text, 'uuid') THEN _text::uuid END
$function$;

-- The client a WhatsApp chat is with, when it is clearly one: the one client of a
-- group, or the one client whose number it is and nobody's on the team. Else null.
CREATE OR REPLACE FUNCTION public.carmen_chat_client_id(_tenant_id uuid, _chat_id text)
RETURNS uuid
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO ''
AS $function$
  SELECT CASE WHEN _chat_id LIKE '%@g.us' THEN (
    SELECT CASE WHEN count(DISTINCT links.client_id) = 1 THEN min(links.client_id::text)::uuid END
    FROM public.whatsapp_groups AS g
    CROSS JOIN LATERAL public.whatsapp_group_client_ids(g.id) AS links(client_id)
    WHERE g.tenant_id = _tenant_id AND g.group_chat_id = _chat_id
  ) ELSE (
    SELECT r.client_ids[1]
    FROM public.resolve_send_recipient(_tenant_id, 'phone', split_part(_chat_id, '@', 1)) AS r
    WHERE _tenant_id IS NOT NULL
      AND r.recipient_kind IN ('client', 'client_contact')
      AND NOT r.sender_staff
      AND cardinality(r.client_ids) = 1
  ) END
$function$;

-- Whom a conversation belongs to. Every WhatsApp session of it with one client
-- makes it that client's; otherwise it is its person's private chat.
CREATE OR REPLACE FUNCTION public.carmen_conversation_scope(
  _tenant_id uuid,
  _source_id uuid,
  OUT client_id uuid,
  OUT owner_user_id uuid
)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO ''
AS $function$
  WITH sessions AS (
    SELECT s.ai_conversation_id,
      public.carmen_memory_uuid(s.connection_user_id) AS line_user_id,
      public.carmen_chat_client_id(_tenant_id, s.chat_id) AS client_id
    FROM public.carmen_whatsapp_sessions AS s
    WHERE s.tenant_id = _tenant_id
      AND (s.id = _source_id OR s.ai_conversation_id = _source_id)
  ), shared AS (
    SELECT min(client_id::text)::uuid AS client_id
    FROM sessions
    HAVING count(*) > 0
      AND count(client_id) = count(*)
      AND count(DISTINCT client_id) = 1
  )
  SELECT
    (SELECT client_id FROM shared),
    CASE WHEN NOT EXISTS (SELECT 1 FROM shared) THEN coalesce(
      (
        SELECT c.user_id
        FROM public.ai_conversations AS c
        WHERE c.tenant_id = _tenant_id
          AND (c.id = _source_id OR c.id IN (SELECT ai_conversation_id FROM sessions))
        LIMIT 1
      ),
      (SELECT line_user_id FROM sessions WHERE line_user_id IS NOT NULL LIMIT 1)
    ) END
$function$;

-- Fills audience, client_id and owner_user_id from what the row already says.
-- It never refuses a row. A row its person opened to everyone stays open until
-- its text changes: the new words were not the ones they opened.
CREATE OR REPLACE FUNCTION public.carmen_memory_set_audience()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_metadata jsonb := '{}'::jsonb;
  v_source   uuid;          -- the conversation or session it was learned from
  v_private  boolean := false; -- it came from a chat
  v_client   uuid;
  v_owner    uuid;
  v_default  text := 'unassigned';
BEGIN
  IF NEW.audience = 'everyone' AND NOT (
    TG_OP = 'UPDATE'
    AND OLD.audience = 'everyone'
    AND OLD.owner_user_id IS NOT NULL
    AND (to_jsonb(OLD) ->> 'summary', to_jsonb(OLD) ->> 'content')
      IS DISTINCT FROM (to_jsonb(NEW) ->> 'summary', to_jsonb(NEW) ->> 'content')
  ) THEN
    RETURN NEW;
  END IF;

  -- The instruction's copy in agent_memory closes in the same write.
  IF TG_TABLE_NAME = 'ai_memory' AND TG_OP = 'UPDATE' AND NEW.audience = 'everyone' THEN
    UPDATE public.agent_memory AS m
    SET audience = 'derive'
    WHERE m.tenant_id = NEW.tenant_id
      AND m.category = NEW.category
      AND m.metadata ->> 'key' = NEW.key
      AND m.owner_user_id IS NOT DISTINCT FROM NEW.user_id
      AND m.audience = 'everyone';
  END IF;

  IF TG_TABLE_NAME = 'carmen_whatsapp_sessions' THEN
    v_private := true;
    v_client := public.carmen_chat_client_id(NEW.tenant_id, NEW.chat_id);
    IF v_client IS NULL THEN
      SELECT c.user_id INTO v_owner
      FROM public.ai_conversations AS c
      WHERE c.id = NEW.ai_conversation_id AND c.tenant_id = NEW.tenant_id;
      v_owner := coalesce(v_owner, public.carmen_memory_uuid(NEW.connection_user_id));
    END IF;

  ELSIF TG_TABLE_NAME = 'carmen_memory_episodes' THEN
    v_metadata := coalesce(NEW.participants, '{}'::jsonb);
    v_source := public.carmen_memory_uuid(
      coalesce(NEW.session_ref, v_metadata ->> 'conversation_id')
    );
    v_owner := public.carmen_memory_uuid(v_metadata ->> 'user_id');
    v_private := NEW.session_ref IS NOT NULL OR v_metadata ? 'user_id';

  ELSIF TG_TABLE_NAME = 'ai_memory' THEN
    v_private := true;
    v_owner := NEW.user_id;

  ELSIF TG_TABLE_NAME = 'agent_memory' THEN
    v_metadata := coalesce(NEW.metadata, '{}'::jsonb);
    v_private := true;
    v_source := public.carmen_memory_uuid(v_metadata ->> 'conversation_id');
    v_owner := public.carmen_memory_uuid(v_metadata ->> 'user_id');

  ELSIF TG_TABLE_NAME = 'carmen_memory_pointers' THEN
    v_metadata := coalesce(NEW.metadata, '{}'::jsonb);
    v_private := v_metadata ? 'session_id' OR NEW.entity_type = 'ai_conversation';
    IF v_private THEN
      v_source := public.carmen_memory_uuid(
        coalesce(v_metadata ->> 'session_id', NEW.entity_id)
      );
      v_owner := public.carmen_memory_uuid(v_metadata ->> 'user_id');
    ELSE
      v_client := public.carmen_memory_uuid(
        CASE WHEN NEW.entity_type = 'client' THEN NEW.entity_id ELSE v_metadata ->> 'client_id' END
      );
      IF v_client IS NULL AND NEW.entity_type = 'task' THEN
        SELECT t.client_id INTO v_client
        FROM public.tasks AS t
        WHERE t.id = public.carmen_memory_uuid(NEW.entity_id) AND t.tenant_id = NEW.tenant_id;
      END IF;
      -- The map of the system, the staff list and instructions written for the
      -- whole organization come from no one's chat.
      IF NEW.category IN ('system_map', 'instructions', 'style')
        OR NEW.entity_type = 'campaigner' THEN
        v_default := 'everyone';
      END IF;
    END IF;
  END IF;

  IF v_source IS NOT NULL THEN
    SELECT s.client_id, coalesce(s.owner_user_id, v_owner)
    INTO v_client, v_owner
    FROM public.carmen_conversation_scope(NEW.tenant_id, v_source) AS s;
  ELSIF v_client IS NULL AND v_metadata ? 'chat_id' THEN
    -- A WhatsApp turn has no conversation, but names its chat.
    v_client := public.carmen_chat_client_id(NEW.tenant_id, v_metadata ->> 'chat_id');
  END IF;

  -- A client that no longer exists leaves the row without one.
  IF v_client IS NOT NULL
    AND NOT EXISTS (SELECT 1 FROM public.clients AS c WHERE c.id = v_client) THEN
    v_client := NULL;
  END IF;

  NEW.client_id := v_client;
  NEW.owner_user_id := CASE WHEN v_client IS NULL THEN v_owner END;
  NEW.audience := CASE
    WHEN v_client IS NOT NULL THEN 'client'
    WHEN v_owner IS NOT NULL THEN 'owner'
    WHEN v_private THEN 'unassigned'
    ELSE v_default
  END;
  RETURN NEW;
END;
$function$;

CREATE TRIGGER carmen_memory_pointers_audience
  BEFORE INSERT OR UPDATE OF audience, category, entity_type, entity_id, metadata, summary
  ON public.carmen_memory_pointers
  FOR EACH ROW EXECUTE FUNCTION public.carmen_memory_set_audience();
CREATE TRIGGER carmen_memory_episodes_audience
  BEFORE INSERT OR UPDATE OF audience, session_ref, participants
  ON public.carmen_memory_episodes
  FOR EACH ROW EXECUTE FUNCTION public.carmen_memory_set_audience();
CREATE TRIGGER agent_memory_audience
  BEFORE INSERT OR UPDATE OF audience, metadata, summary
  ON public.agent_memory
  FOR EACH ROW EXECUTE FUNCTION public.carmen_memory_set_audience();
CREATE TRIGGER ai_memory_audience
  BEFORE INSERT OR UPDATE OF audience, user_id, content
  ON public.ai_memory
  FOR EACH ROW EXECUTE FUNCTION public.carmen_memory_set_audience();
CREATE TRIGGER carmen_whatsapp_sessions_audience
  BEFORE INSERT OR UPDATE OF audience, chat_id, ai_conversation_id, connection_user_id
  ON public.carmen_whatsapp_sessions
  FOR EACH ROW EXECUTE FUNCTION public.carmen_memory_set_audience();

-- The rows already stored, through the same trigger. updated_at keeps its value.
ALTER TABLE public.carmen_memory_pointers DISABLE TRIGGER carmen_memory_pointers_updated_at;
ALTER TABLE public.carmen_memory_episodes DISABLE TRIGGER carmen_memory_episodes_updated_at;
ALTER TABLE public.agent_memory DISABLE TRIGGER trg_am_updated;
-- An instruction's copy in agent_memory names its key; ai_memory knows whose it is.
UPDATE public.agent_memory AS m
SET metadata = m.metadata || jsonb_build_object('user_id', source.user_id)
FROM (
  SELECT tenant_id, category, key, min(user_id::text) AS user_id
  FROM public.ai_memory
  GROUP BY tenant_id, category, key
  HAVING count(*) = 1 AND count(user_id) = 1
) AS source
WHERE m.tenant_id = source.tenant_id
  AND m.category = source.category
  AND m.metadata ->> 'key' = source.key
  AND public.carmen_memory_uuid(m.metadata ->> 'user_id') IS NULL;
UPDATE public.carmen_whatsapp_sessions SET audience = 'derive';
UPDATE public.carmen_memory_pointers SET audience = 'derive';
UPDATE public.carmen_memory_episodes SET audience = 'derive';
UPDATE public.agent_memory SET audience = 'derive';
UPDATE public.ai_memory SET audience = 'derive';
ALTER TABLE public.carmen_memory_pointers ENABLE TRIGGER carmen_memory_pointers_updated_at;
ALTER TABLE public.carmen_memory_episodes ENABLE TRIGGER carmen_memory_episodes_updated_at;
ALTER TABLE public.agent_memory ENABLE TRIGGER trg_am_updated;

ALTER TABLE public.carmen_memory_pointers ADD CONSTRAINT carmen_memory_pointers_audience_check
  CHECK (audience IN ('everyone', 'client', 'owner', 'unassigned'));
ALTER TABLE public.carmen_memory_episodes ADD CONSTRAINT carmen_memory_episodes_audience_check
  CHECK (audience IN ('everyone', 'client', 'owner', 'unassigned'));
ALTER TABLE public.agent_memory ADD CONSTRAINT agent_memory_audience_check
  CHECK (audience IN ('everyone', 'client', 'owner', 'unassigned'));
ALTER TABLE public.ai_memory ADD CONSTRAINT ai_memory_audience_check
  CHECK (audience IN ('everyone', 'client', 'owner', 'unassigned'));
ALTER TABLE public.carmen_whatsapp_sessions ADD CONSTRAINT carmen_whatsapp_sessions_audience_check
  CHECK (audience IN ('everyone', 'client', 'owner', 'unassigned'));

-- What each member may read, worked out ahead so that an answer does not wait
-- for it: user_can_access_client over an organization's clients takes from a
-- tenth of a second to seconds.
--
-- A prepared row counts only while nothing it was worked out from has changed.
-- Each change to roles, memberships, agencies, assignments or clients is logged
-- with its transaction, and a prepared row keeps the snapshot it was read in. A
-- change that snapshot did not see makes the row stale the moment it commits,
-- and the gate then works the answer out from the live tables.
CREATE TABLE public.carmen_memory_access (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  audiences text[] NOT NULL,
  client_ids uuid[] NOT NULL,
  read_in pg_snapshot NOT NULL,
  computed_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, tenant_id)
);

-- One line per change; user_id is null when it can touch anyone.
CREATE TABLE public.carmen_memory_access_changes (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  changed_in xid8 NOT NULL DEFAULT pg_current_xact_id(),
  user_id uuid
);
CREATE INDEX carmen_memory_access_changes_changed_in_idx
  ON public.carmen_memory_access_changes (changed_in);

-- Server only: no policies, no grants to signed-in users.
ALTER TABLE public.carmen_memory_access ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.carmen_memory_access_changes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.carmen_memory_access, public.carmen_memory_access_changes
  FROM PUBLIC, anon, authenticated;

-- Logs a change to one of the tables client access and roles are read from.
CREATE OR REPLACE FUNCTION public.carmen_memory_access_changed()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
BEGIN
  IF TG_ARGV[0] = 'anyone' THEN
    INSERT INTO public.carmen_memory_access_changes (user_id) VALUES (NULL);
  ELSE
    -- The column that holds the user: both values when an update moves it.
    INSERT INTO public.carmen_memory_access_changes (user_id)
    SELECT DISTINCT changed.user_id
    FROM (VALUES
      (CASE WHEN TG_OP <> 'INSERT' THEN (to_jsonb(OLD) ->> TG_ARGV[0])::uuid END),
      (CASE WHEN TG_OP <> 'DELETE' THEN (to_jsonb(NEW) ->> TG_ARGV[0])::uuid END)
    ) AS changed(user_id)
    WHERE changed.user_id IS NOT NULL;
  END IF;
  RETURN NULL;
END;
$function$;

CREATE TRIGGER carmen_memory_access_changed AFTER INSERT OR UPDATE OR DELETE ON public.user_roles
  FOR EACH ROW EXECUTE FUNCTION public.carmen_memory_access_changed('user_id');
CREATE TRIGGER carmen_memory_access_changed AFTER INSERT OR UPDATE OR DELETE ON public.tenant_users
  FOR EACH ROW EXECUTE FUNCTION public.carmen_memory_access_changed('user_id');
CREATE TRIGGER carmen_memory_access_changed AFTER INSERT OR UPDATE OR DELETE ON public.user_managed_agencies
  FOR EACH ROW EXECUTE FUNCTION public.carmen_memory_access_changed('user_id');
CREATE TRIGGER carmen_memory_access_changed AFTER INSERT OR DELETE ON public.user_active_tenant
  FOR EACH ROW EXECUTE FUNCTION public.carmen_memory_access_changed('user_id');
CREATE TRIGGER carmen_memory_access_changed_update AFTER UPDATE ON public.user_active_tenant
  FOR EACH ROW WHEN (OLD IS DISTINCT FROM NEW)
  EXECUTE FUNCTION public.carmen_memory_access_changed('user_id');
CREATE TRIGGER carmen_memory_access_changed AFTER INSERT OR DELETE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.carmen_memory_access_changed('id');
CREATE TRIGGER carmen_memory_access_changed_update AFTER UPDATE ON public.profiles
  FOR EACH ROW WHEN (
    (OLD.campaigner_id, OLD.sales_person_id) IS DISTINCT FROM (NEW.campaigner_id, NEW.sales_person_id)
  ) EXECUTE FUNCTION public.carmen_memory_access_changed('id');
CREATE TRIGGER carmen_memory_access_changed AFTER INSERT OR UPDATE OR DELETE ON public.client_team
  FOR EACH STATEMENT EXECUTE FUNCTION public.carmen_memory_access_changed('anyone');
CREATE TRIGGER carmen_memory_access_changed AFTER INSERT OR UPDATE OR DELETE ON public.sales_person_agencies
  FOR EACH STATEMENT EXECUTE FUNCTION public.carmen_memory_access_changed('anyone');
CREATE TRIGGER carmen_memory_access_changed AFTER INSERT OR UPDATE OR DELETE ON public.agency_tenant_access
  FOR EACH STATEMENT EXECUTE FUNCTION public.carmen_memory_access_changed('anyone');
CREATE TRIGGER carmen_memory_access_changed AFTER INSERT OR DELETE ON public.campaigners
  FOR EACH STATEMENT EXECUTE FUNCTION public.carmen_memory_access_changed('anyone');
CREATE TRIGGER carmen_memory_access_changed_update AFTER UPDATE ON public.campaigners
  FOR EACH ROW WHEN ((OLD.role, OLD.tenant_id) IS DISTINCT FROM (NEW.role, NEW.tenant_id))
  EXECUTE FUNCTION public.carmen_memory_access_changed('anyone');
CREATE TRIGGER carmen_memory_access_changed AFTER INSERT OR DELETE ON public.clients
  FOR EACH STATEMENT EXECUTE FUNCTION public.carmen_memory_access_changed('anyone');
CREATE TRIGGER carmen_memory_access_changed_update AFTER UPDATE ON public.clients
  FOR EACH ROW WHEN (
    (OLD.tenant_id, OLD.agency_id, OLD.is_seo_client, OLD.services)
    IS DISTINCT FROM (NEW.tenant_id, NEW.agency_id, NEW.is_seo_client, NEW.services)
  ) EXECUTE FUNCTION public.carmen_memory_access_changed('anyone');

-- What one person may read in an organization, from the live tables. Someone who
-- is not a member gets nothing.
CREATE OR REPLACE FUNCTION public.carmen_memory_access_live(
  p_user_id uuid,
  p_tenant_id uuid,
  OUT audiences text[],
  OUT client_ids uuid[]
)
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO ''
AS $function$
BEGIN
  audiences := ARRAY[]::text[];
  client_ids := ARRAY[]::uuid[];
  IF public.is_super_admin(p_user_id) THEN
    audiences := ARRAY['everyone', 'client', 'owner', 'unassigned'];
    RETURN;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.tenant_users AS tu
    WHERE tu.user_id = p_user_id AND tu.tenant_id = p_tenant_id
  ) THEN
    RETURN;
  END IF;

  -- An owner reads the memories of every client, so no list is needed.
  IF public.carmen_manager_is_owner_of(p_user_id, p_tenant_id) THEN
    audiences := ARRAY['everyone', 'client'];
    RETURN;
  END IF;

  audiences := ARRAY['everyone'];
  client_ids := ARRAY(
    SELECT c.id
    FROM public.clients AS c
    WHERE (
        c.tenant_id = p_tenant_id
        OR c.agency_id IN (
          SELECT ata.agency_id FROM public.agency_tenant_access AS ata
          WHERE ata.accessing_tenant_id = p_tenant_id
        )
      )
      AND public.user_can_access_client(p_user_id, c.id)
  );
END;
$function$;

-- Whether a prepared row still holds: no change its snapshot missed, no older
-- than an hour, and not copied from another database.
CREATE OR REPLACE FUNCTION public.carmen_memory_access_current(p_row public.carmen_memory_access)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO ''
AS $function$
  SELECT p_row.computed_at > now() - interval '1 hour'
    AND pg_snapshot_xmax(p_row.read_in) <= pg_snapshot_xmax(pg_current_snapshot())
    AND NOT EXISTS (
      SELECT 1
      FROM public.carmen_memory_access_changes AS ch
      WHERE ch.changed_in >= pg_snapshot_xmin(p_row.read_in)
        AND NOT pg_visible_in_snapshot(ch.changed_in, p_row.read_in)
        AND (ch.user_id IS NULL OR ch.user_id = p_row.user_id)
    )
$function$;

-- The gate: which audiences and which clients' memories a reader gets in an
-- organization. Someone signed in asks only about themselves; the server asks
-- for the person it answers.
CREATE OR REPLACE FUNCTION public.carmen_memory_gate(
  p_user_id uuid,
  p_tenant_id uuid,
  OUT audiences text[],
  OUT client_ids uuid[]
)
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_ready public.carmen_memory_access;
BEGIN
  audiences := ARRAY[]::text[];
  client_ids := ARRAY[]::uuid[];
  IF p_user_id IS NULL OR p_tenant_id IS NULL
    OR (auth.uid() IS NOT NULL AND auth.uid() <> p_user_id) THEN
    RETURN;
  END IF;

  SELECT * INTO v_ready
  FROM public.carmen_memory_access AS a
  WHERE a.user_id = p_user_id AND a.tenant_id = p_tenant_id;
  IF FOUND AND public.carmen_memory_access_current(v_ready) THEN
    audiences := v_ready.audiences;
    client_ids := v_ready.client_ids;
    RETURN;
  END IF;

  SELECT live.audiences, live.client_ids INTO audiences, client_ids
  FROM public.carmen_memory_access_live(p_user_id, p_tenant_id) AS live;
END;
$function$;

-- The gate for a WhatsApp group, whose members may be anyone: the one client the
-- group belongs to, and nothing else. No client, or several, opens nothing.
CREATE OR REPLACE FUNCTION public.carmen_group_memory_gate(
  p_tenant_id uuid,
  p_group_chat_id text,
  OUT audiences text[],
  OUT client_ids uuid[]
)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO ''
AS $function$
  SELECT ARRAY[]::text[],
    CASE WHEN p_group_chat_id LIKE '%@g.us'
      THEN array_remove(ARRAY[public.carmen_chat_client_id(p_tenant_id, p_group_chat_id)], NULL)
      ELSE ARRAY[]::uuid[]
    END
$function$;

-- Prepares every member whose row is missing or stale, one statement each so the
-- stored snapshot is the one the answer was read in. Returns how many.
CREATE OR REPLACE FUNCTION public.carmen_memory_access_prepare()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_member record;
  v_count  integer := 0;
BEGIN
  -- One run at a time: a slower run could store an answer older than a change
  -- that this one has already cleared from the log.
  IF NOT pg_try_advisory_xact_lock(hashtextextended('carmen_memory_access_prepare', 0)) THEN
    RETURN 0;
  END IF;

  DELETE FROM public.carmen_memory_access AS a
  WHERE NOT EXISTS (
    SELECT 1 FROM public.tenant_users AS tu
    WHERE tu.user_id = a.user_id AND tu.tenant_id = a.tenant_id
  );
  FOR v_member IN
    SELECT DISTINCT tu.user_id, tu.tenant_id
    FROM public.tenant_users AS tu
    JOIN auth.users AS u ON u.id = tu.user_id
    LEFT JOIN public.carmen_memory_access AS a
      ON a.user_id = tu.user_id AND a.tenant_id = tu.tenant_id
    WHERE a.user_id IS NULL
      OR a.computed_at < now() - interval '30 minutes'
      OR NOT public.carmen_memory_access_current(a)
  LOOP
    INSERT INTO public.carmen_memory_access AS a (user_id, tenant_id, audiences, client_ids, read_in, computed_at)
    SELECT v_member.user_id, v_member.tenant_id, live.audiences, live.client_ids,
      pg_current_snapshot(), now()
    FROM public.carmen_memory_access_live(v_member.user_id, v_member.tenant_id) AS live
    ON CONFLICT (user_id, tenant_id) DO UPDATE
    SET audiences = EXCLUDED.audiences, client_ids = EXCLUDED.client_ids,
      read_in = EXCLUDED.read_in, computed_at = EXCLUDED.computed_at;
    v_count := v_count + 1;
  END LOOP;

  -- Changes that every prepared row has already seen.
  DELETE FROM public.carmen_memory_access_changes AS ch
  WHERE ch.changed_in < (
    SELECT min(pg_snapshot_xmin(a.read_in)::text::numeric)::text::xid8
    FROM public.carmen_memory_access AS a
  );
  RETURN v_count;
END;
$function$;

SELECT public.carmen_memory_access_prepare();
SELECT cron.schedule('carmen-memory-access-prepare', '* * * * *',
  $cron$SELECT public.carmen_memory_access_prepare()$cron$);

-- Opens one of Carmen's memories to everyone in the organization, or closes it
-- again. The person it came from decides, or a super admin. An instruction is
-- stored twice, in agent_memory and in ai_memory under the same key, and both follow.
CREATE OR REPLACE FUNCTION public.carmen_memory_share(p_memory_id uuid, p_everyone boolean)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_user     uuid := auth.uid();
  v_tenant   uuid := public.get_user_tenant_id(auth.uid());
  v_super    boolean := public.is_super_admin(auth.uid());
  v_audience text := CASE WHEN p_everyone THEN 'everyone' ELSE 'derive' END;
  v_memory   public.agent_memory;
  v_result   text;
BEGIN
  UPDATE public.carmen_memory_pointers AS m
  SET audience = v_audience
  WHERE m.id = p_memory_id AND m.tenant_id = v_tenant
    AND (m.owner_user_id = v_user OR v_super)
  RETURNING m.audience INTO v_result;

  IF v_result IS NULL THEN
    UPDATE public.agent_memory AS m
    SET audience = v_audience
    WHERE m.id = p_memory_id AND m.tenant_id = v_tenant
      AND (m.owner_user_id = v_user OR v_super)
    RETURNING m.* INTO v_memory;
    v_result := v_memory.audience;
    UPDATE public.ai_memory AS a
    SET audience = v_audience
    WHERE a.tenant_id = v_tenant
      AND a.category = v_memory.category
      AND a.key = v_memory.metadata ->> 'key'
      AND a.user_id IS NOT DISTINCT FROM v_memory.owner_user_id;
  END IF;

  IF v_result IS NULL THEN
    RAISE EXCEPTION 'memory not found or not yours to share' USING ERRCODE = '42501';
  END IF;
  RETURN v_result;
END;
$function$;

-- Policies. The same condition on each table: the reader's own rows, the
-- audiences the gate gives them, and the clients they may open.
DROP POLICY IF EXISTS cmp_select_tenant ON public.carmen_memory_pointers;
DROP POLICY IF EXISTS cme_select_tenant ON public.carmen_memory_episodes;
DROP POLICY IF EXISTS agent_memory_select ON public.agent_memory;
DROP POLICY IF EXISTS agent_memory_write ON public.agent_memory;
DROP POLICY IF EXISTS carmen_whatsapp_sessions_select ON public.carmen_whatsapp_sessions;
DROP POLICY IF EXISTS carmen_whatsapp_sessions_update ON public.carmen_whatsapp_sessions;

DO $policies$
DECLARE
  v_table text;
  v_gate  constant text := 'public.carmen_memory_gate((SELECT auth.uid()), public.get_user_tenant_id((SELECT auth.uid())))';
  v_reads text;
BEGIN
  v_reads := format($cond$(
    (SELECT public.is_super_admin(auth.uid()))
    OR (
      tenant_id = (SELECT public.get_user_tenant_id(auth.uid()))
      AND (
        owner_user_id = (SELECT auth.uid())
        OR audience = ANY ((SELECT g.audiences FROM %1$s AS g)::text[])
        OR client_id = ANY ((SELECT g.client_ids FROM %1$s AS g)::uuid[])
      )
    )
  )$cond$, v_gate);

  FOREACH v_table IN ARRAY ARRAY[
    'carmen_memory_pointers', 'carmen_memory_episodes', 'agent_memory', 'carmen_whatsapp_sessions'
  ] LOOP
    EXECUTE format('CREATE POLICY %I ON public.%I FOR SELECT TO authenticated USING %s',
      v_table || '_gate_select', v_table, v_reads);
  END LOOP;

  -- The chat screen pauses and ends the sessions its user can read, in the active organization.
  EXECUTE format('CREATE POLICY carmen_whatsapp_sessions_gate_update ON public.carmen_whatsapp_sessions FOR UPDATE TO authenticated USING (tenant_id = (SELECT public.get_user_tenant_id(auth.uid())) AND %s)', v_reads);
END;
$policies$;

-- ai_memory has no policies: only the server reads it, through the same gate.

-- The memory screen deletes a person's own memories.
CREATE POLICY agent_memory_delete ON public.agent_memory
FOR DELETE TO authenticated
USING (
  (SELECT public.is_super_admin(auth.uid()))
  OR (
    tenant_id = (SELECT public.get_user_tenant_id(auth.uid()))
    AND owner_user_id = (SELECT auth.uid())
  )
);

-- Signed-in users read, end a session and delete a memory; the server writes the rest.
REVOKE ALL ON public.carmen_memory_pointers, public.carmen_memory_episodes,
  public.agent_memory, public.ai_memory, public.carmen_whatsapp_sessions
  FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.carmen_memory_pointers, public.carmen_memory_episodes,
  public.agent_memory, public.carmen_whatsapp_sessions TO authenticated;
GRANT DELETE ON public.agent_memory TO authenticated;
GRANT UPDATE (status, ended_at) ON public.carmen_whatsapp_sessions TO authenticated;

-- Semantic search over the pointers, through the gate's answer: a person's own
-- rows, the given audiences and the given clients. The server passes them.
DROP FUNCTION public.kb_match_pointers(uuid, public.vector, text, integer, integer);
CREATE FUNCTION public.kb_match_pointers(
  p_tenant_id uuid,
  p_query_embedding public.vector,
  p_audiences text[],
  p_client_ids uuid[],
  p_owner_user_id uuid DEFAULT NULL,
  p_category text DEFAULT NULL,
  p_since_days integer DEFAULT NULL,
  p_limit integer DEFAULT 20
)
RETURNS TABLE(
  id uuid, category text, subcategory text, path text, entity_type text, entity_id text,
  title text, summary text, ref_date timestamptz, similarity double precision
)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT p.id, p.category, p.subcategory, p.path, p.entity_type, p.entity_id, p.title, p.summary,
    p.ref_date, 1 - (p.summary_embedding <=> p_query_embedding) AS similarity
  FROM public.carmen_memory_pointers AS p
  WHERE p.tenant_id = p_tenant_id
    AND p.summary_embedding IS NOT NULL
    AND (
      p.audience = ANY (p_audiences)
      OR p.client_id = ANY (p_client_ids)
      OR p.owner_user_id = p_owner_user_id
    )
    AND (p_category IS NULL OR p.category = p_category)
    AND (p_since_days IS NULL OR p.ref_date >= now() - make_interval(days => p_since_days))
  ORDER BY p.summary_embedding <=> p_query_embedding
  LIMIT p_limit;
$function$;

-- The same for one agent's own memories.
DROP FUNCTION public.match_agent_memory(uuid, public.vector, integer);
CREATE FUNCTION public.match_agent_memory(
  p_tenant_id uuid,
  p_agent_id uuid,
  p_query_embedding public.vector,
  p_audiences text[],
  p_client_ids uuid[],
  p_owner_user_id uuid DEFAULT NULL,
  p_limit integer DEFAULT 8
)
RETURNS TABLE(
  id uuid, title text, summary text, category text, importance integer, similarity double precision
)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT m.id, m.title, m.summary, m.category, m.importance,
    1 - (m.summary_embedding <=> p_query_embedding) AS similarity
  FROM public.agent_memory AS m
  WHERE m.tenant_id = p_tenant_id
    AND m.agent_id = p_agent_id
    AND m.summary_embedding IS NOT NULL
    AND (
      m.audience = ANY (p_audiences)
      OR m.client_id = ANY (p_client_ids)
      OR m.owner_user_id = p_owner_user_id
    )
  ORDER BY m.summary_embedding <=> p_query_embedding
  LIMIT p_limit;
$function$;

REVOKE ALL ON FUNCTION public.carmen_memory_uuid(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.carmen_chat_client_id(uuid, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.carmen_conversation_scope(uuid, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.carmen_memory_set_audience() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.carmen_memory_access_changed() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.carmen_memory_access_live(uuid, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.carmen_memory_access_current(public.carmen_memory_access) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.carmen_memory_access_prepare() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.carmen_memory_gate(uuid, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.carmen_group_memory_gate(uuid, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.carmen_memory_share(uuid, boolean) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.kb_match_pointers(uuid, public.vector, text[], uuid[], uuid, text, integer, integer)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.match_agent_memory(uuid, uuid, public.vector, text[], uuid[], uuid, integer)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.carmen_memory_gate(uuid, uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.carmen_group_memory_gate(uuid, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.carmen_memory_share(uuid, boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.kb_match_pointers(uuid, public.vector, text[], uuid[], uuid, text, integer, integer)
  TO service_role;
GRANT EXECUTE ON FUNCTION public.match_agent_memory(uuid, uuid, public.vector, text[], uuid[], uuid, integer)
  TO service_role;
