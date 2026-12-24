-- A third approval switch per org: whether an automation's follow-ups to a lead
-- or client wait in agent_approval_queue.
--
-- Off by default, as today, for every org and for an org with no row. With it on,
-- a run a delay step paused stops at `awaiting_approval` when its time comes and
-- the next steps message a contact (automation-delay-worker). Approving puts it
-- back to `waiting` with approved_at set; the worker then runs its usual checks
-- and the steps. A rejected run is never released.
--
-- The policies and grants of both tables are unchanged. No row is updated and
-- nothing is sent on deploy. Safe to re-run.

ALTER TABLE public.tenant_agent_approval_settings
  ADD COLUMN IF NOT EXISTS follow_ups_require_approval boolean NOT NULL DEFAULT false;

COMMENT ON COLUMN public.tenant_agent_approval_settings.follow_ups_require_approval IS
  'Whether an automation''s message to a contact after a delay step waits for approval. No row = off.';

ALTER TABLE public.automation_delayed_runs
  ADD COLUMN IF NOT EXISTS approved_at timestamptz;

COMMENT ON COLUMN public.automation_delayed_runs.approved_at IS
  'When a person approved the messages after this wait. Null: not asked, or not approved yet.';

ALTER TABLE public.automation_delayed_runs
  DROP CONSTRAINT IF EXISTS automation_delayed_runs_status_check;
ALTER TABLE public.automation_delayed_runs
  ADD CONSTRAINT automation_delayed_runs_status_check
  CHECK (status IN ('waiting', 'awaiting_approval', 'resuming', 'resumed', 'cancelled', 'failed'));
