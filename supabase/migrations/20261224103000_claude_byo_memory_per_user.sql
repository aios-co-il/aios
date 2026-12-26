-- AIOS × Claude: the memory a member's Claude keeps through claude-byo-mcp is that member's own,
-- no longer one set of notes per org. Rows still belong to the org (tenant_id) and leave with it
-- or with the user. Policies and grants are unchanged.
--
-- Existing notes go to whoever wrote them last. A note with no writer keeps user_id null and
-- the connector no longer reads it; nothing is deleted.
-- Triggers fired: trg_tenant_pa_memory_updated_at (updated_at moves on the backfilled notes).
-- Rollback: drop tenant_pa_memory_user_key_uq and the column, then recreate the unique index
-- tenant_pa_memory_key_uq on (tenant_id, key), which needs one note per key in each org.
ALTER TABLE public.tenant_pa_memory
  ADD COLUMN IF NOT EXISTS user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE;

UPDATE public.tenant_pa_memory
SET user_id = updated_by
WHERE user_id IS NULL
  AND updated_by IS NOT NULL;

-- Two members may each keep a note under the same key.
CREATE UNIQUE INDEX IF NOT EXISTS tenant_pa_memory_user_key_uq
  ON public.tenant_pa_memory (tenant_id, user_id, key);
DROP INDEX IF EXISTS public.tenant_pa_memory_key_uq;

COMMENT ON TABLE public.tenant_pa_memory IS
  'Lasting memory of each member''s own Claude (AIOS × Claude), per org and user; read and written through the connector.';
COMMENT ON COLUMN public.tenant_pa_memory.user_id IS
  'The member whose Claude keeps the note, and the only one it is read for. Null = an old note with no known writer.';
