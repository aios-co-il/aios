-- The owner's request (28.12): the "מחפשים את דוד" automation alerts only when a group message tags
-- him or speaks to him. Its keyword matched anywhere, so a city, a lead's name or a message about
-- him also alerted.
--
-- Turns on the trigger's "addressed" match and takes the tagged number from the automation's own
-- recipient. Pinned to one trigger step of one org; a database without it is unchanged.
--
-- Triggers fired: trg_carmen_allowed_phones_activation, which only acts on newly added Carmen
-- allowed phones, so it does nothing here. No message is sent or replayed.
-- Rollback: choose "ההודעה מכילה את המילה" in the trigger's settings.
UPDATE public.automation_flow_steps AS trigger_step
SET configuration = trigger_step.configuration || jsonb_build_object(
  'keyword_match', 'addressed',
  'mention_phones', action_step.configuration #>> '{recipients,0,phone}'
)
FROM public.automation_flow_steps AS action_step
WHERE trigger_step.id = '6b1bdb1f-6a57-48b9-86fc-e1f19f094b77'
  AND trigger_step.tenant_id = '2dcdaac6-41bf-42cc-86bf-9a0b4b2e6019'
  AND NOT trigger_step.configuration ? 'keyword_match'
  AND action_step.id = 'aa9e735a-bd31-4be9-af1d-c9d3bf82d934'
  AND action_step.tenant_id = trigger_step.tenant_id
  AND action_step.automation_id = trigger_step.automation_id
  AND action_step.configuration #>> '{recipients,0,phone}' IS NOT NULL;
