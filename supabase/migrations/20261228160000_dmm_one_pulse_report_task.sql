-- DMM's owner asked Carmen for the twice-weekly pulse reports in several messages, and each one
-- became its own recurring task: four tasks at 09:00 that cover the same reports. Keep one task
-- with every recipient and turn the other three off. The kept task keeps its schedule
-- (Sunday and Wednesday, 09:00) and its next run; nothing is sent by this migration.
update public.agent_tasks
set title = 'דוחות דופק פעמיים בשבוע: קמפיינרים ופליקס',
    description = $brief$לשלוח דוחות דופק בוואטסאפ, הודעה אחת לכל נמען, לפי הסדר הזה:
1. שנייה: get_latest_campaign_pulse עם campaigner_name "שנייה", ואז send_whatsapp_to_staff אל "שנייה" עם whatsapp_digest כלשונו.
2. אביעד: אותו דבר עם campaigner_name "אביעד", ולשלוח אל "אביעד".
3. לאון: אותו דבר עם campaigner_name "לאון", ולשלוח אל "לאון".
4. פליקס: get_latest_campaign_pulse בלי campaigner_name, כלומר כל לקוחות הארגון, ולשלוח אל "פליקס".
לא לשלוח לאף אחד אחר, ולא לשלוח לאותו נמען פעמיים. אם שליחה נכשלה, להמשיך לנמען הבא ולציין את זה בסוף.
בסיום לכתוב "סיימתי" ולמי נשלח.$brief$,
    task_skills = '["pulse_check", "campaigner"]'::jsonb,
    updated_at = now()
where id = 'c89a5e1f-8e28-428a-8b22-2e917a009e4b'
  and tenant_id = '6ad8f321-25db-4a04-8e44-e57a7c8961b2';

update public.agent_tasks
set enabled = false,
    updated_at = now()
where id in (
    '1d3915f7-d5bc-4054-93e8-aa71d9c8a44b',
    'cf5059ed-f50d-4a07-a7fa-53d09b5e996d',
    'cabcd9a0-4507-46a8-9f46-599e42632cde'
  )
  and tenant_id = '6ad8f321-25db-4a04-8e44-e57a7c8961b2';
