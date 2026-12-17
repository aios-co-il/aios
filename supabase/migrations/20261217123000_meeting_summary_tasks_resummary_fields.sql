-- Re-summary: refresh owner and due fields on existing summary tasks (same title).
create or replace function public.sync_meeting_summary_tasks()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if TG_OP = 'UPDATE' and new.client_id is distinct from old.client_id then
    update public.meeting_summary_tasks t
       set client_id = new.client_id, updated_at = now()
     where t.tenant_id = new.tenant_id and t.recording_id = new.id;
  end if;

  if TG_OP = 'INSERT' or new.summary_tasks is distinct from old.summary_tasks then
    if jsonb_typeof(new.summary_tasks) = 'array' then
      insert into public.meeting_summary_tasks
        (tenant_id, recording_id, client_id, title, owner, due_date, due_text, source)
      select new.tenant_id, new.id, new.client_id,
             left(btrim(item->>'title'), 300),
             left(nullif(btrim(item->>'owner'), ''), 120),
             case when (item->>'due_date') ~ '^\d{4}-\d{2}-\d{2}$'
                  then (item->>'due_date')::date end,
             left(nullif(btrim(item->>'due_text'), ''), 120),
             'summary'
        from jsonb_array_elements(new.summary_tasks) as item
       where jsonb_typeof(item) = 'object'
         and coalesce(btrim(item->>'title'), '') <> ''
      on conflict (tenant_id, recording_id, title) do update
         set owner = excluded.owner,
             due_date = excluded.due_date,
             due_text = excluded.due_text,
             client_id = excluded.client_id,
             updated_at = now()
       where public.meeting_summary_tasks.source = 'summary';
    end if;
  end if;

  return new;
end;
$$;

revoke all on function public.sync_meeting_summary_tasks() from public, anon, authenticated;
