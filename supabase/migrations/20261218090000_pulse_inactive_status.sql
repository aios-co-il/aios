-- A client whose every campaign is paused or ended gets the pulse status
-- 'inactive' ("אין קמפיין פעיל"): its own bucket, not red or yellow, and no
-- cost-per-lead flags from the days before the pause.
alter table public.campaign_pulse_snapshots
  drop constraint if exists campaign_pulse_snapshots_status_check,
  drop constraint if exists campaign_pulse_snapshots_lead_goal_status_check,
  drop constraint if exists campaign_pulse_snapshots_ecommerce_goal_status_check;

alter table public.campaign_pulse_snapshots
  add constraint campaign_pulse_snapshots_status_check
    check (status = any (array['healthy', 'warning', 'critical', 'no_data', 'inactive'])),
  add constraint campaign_pulse_snapshots_lead_goal_status_check
    check (lead_goal_status is null
      or lead_goal_status = any (array['healthy', 'warning', 'critical', 'no_data', 'inactive'])),
  add constraint campaign_pulse_snapshots_ecommerce_goal_status_check
    check (ecommerce_goal_status is null
      or ecommerce_goal_status = any (array['healthy', 'warning', 'critical', 'no_data', 'inactive']));
