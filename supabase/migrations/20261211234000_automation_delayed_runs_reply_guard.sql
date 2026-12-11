-- Delay steps that stop when the lead replies.
--
-- A follow-up after a delay step went out even when the lead had already
-- answered on WhatsApp: the status guard only works for runs that a status
-- change started, and an inbound message changes no lead status. A delay step
-- with `delay_stop_if_lead_replied` now stores {lead_id, since} here, and
-- automation-delay-worker cancels the wait when chat_messages holds an inbound
-- message from that lead after `since`.
--
-- Nothing is sent or replayed on deploy: existing waits keep a null guard and
-- resume as before. The table stays service_role only. No new index: the
-- worker's lookup uses idx_chat_messages_tenant_lead / idx_chat_messages_lead_direction_read.

alter table public.automation_delayed_runs
  add column if not exists reply_guard jsonb;

comment on column public.automation_delayed_runs.reply_guard is
  'Set when the delay step stops on a lead reply: {lead_id, since}. Null resumes without the check.';

