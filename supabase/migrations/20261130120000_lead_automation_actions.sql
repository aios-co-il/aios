-- Simple (non-flow) automations store action_type in the automation_action enum.
-- The lead actions (tag a lead, assign it to an agency) need their values there;
-- flow steps keep action_type as text and need no change.
ALTER TYPE "public"."automation_action" ADD VALUE IF NOT EXISTS 'add_lead_tag';
ALTER TYPE "public"."automation_action" ADD VALUE IF NOT EXISTS 'assign_agency';
