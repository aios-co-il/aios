-- DMM's owner asked Carmen for the twice-weekly pulse reports in several messages, and each one
-- became its own recurring AI task. Keep one task and let it send the saved pulse without AI
-- (result.pulse_report, run-agent-task/pulse-report): three campaigners get their own clients and
-- the owner gets the whole org. It keeps its schedule (Sunday and Wednesday, 09:00) and its next
-- run; this migration sends nothing.
update public.agent_tasks
set title = 'דוחות דופק פעמיים בשבוע: קמפיינרים ופליקס',
    description = 'שליחה אוטומטית של הדופק השמור, בלי AI: כל קמפיינר מקבל את הלקוחות שלו, ופליקס את כל הארגון.',
    result = jsonb_build_object(
      'pulse_report', jsonb_build_object(
        'campaigner_ids', jsonb_build_array(
          'ccf77474-9b32-4745-92d9-521333210001',
          'c906c4e4-f97d-4003-a314-b5221337129a',
          'ea9474ab-4d3c-4edf-917a-936c76b53e52'
        ),
        'whole_org_ids', jsonb_build_array('2b1c86af-517d-42a9-b753-38a956b28e40')
      )
    ),
    updated_at = now()
where id = 'c89a5e1f-8e28-428a-8b22-2e917a009e4b'
  and tenant_id = '6ad8f321-25db-4a04-8e44-e57a7c8961b2';

-- The three duplicates.
update public.agent_tasks
set enabled = false,
    updated_at = now()
where id in (
    '1d3915f7-d5bc-4054-93e8-aa71d9c8a44b',
    'cf5059ed-f50d-4a07-a7fa-53d09b5e996d',
    'cabcd9a0-4507-46a8-9f46-599e42632cde'
  )
  and tenant_id = '6ad8f321-25db-4a04-8e44-e57a7c8961b2';
