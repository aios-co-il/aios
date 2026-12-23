-- DMM's recurring task a97ac191 was stored as a plain WhatsApp reminder although its brief is
-- work for the agent ("check task <id>; if it is still open, remind Shanaya"), so each run
-- sent the raw instruction to the requester (23.12 07:00Z). Pause it until it is recreated as
-- agent work; create_agent_task no longer stores such briefs as reminders.
update public.agent_tasks
set enabled = false,
    updated_at = now()
where id = 'a97ac191-5073-4372-90ad-3ee3b2b7fc65'
  and tenant_id = '6ad8f321-25db-4a04-8e44-e57a7c8961b2'
  and result ? 'reminder_delivery';
