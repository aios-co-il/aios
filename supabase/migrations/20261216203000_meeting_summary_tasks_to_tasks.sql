-- Mirror meeting-summary tasks into public.tasks for CRM notifications (aios#1769).
-- Link-added tasks (source = link) stay out of public.tasks so share visitors do not
-- enqueue assignment WhatsApp. Backfill touches every existing summary row and
-- fires notify_task_notification_worker — needs David migration approval.

alter table public.tasks
  add column if not exists metadata jsonb not null default '{}'::jsonb;

comment on column public.tasks.metadata is
  'App-owned JSON; meeting-summary sync stores recording_id and meeting_summary_task_id.';

create unique index if not exists tasks_meeting_summary_task_uniq
  on public.tasks (tenant_id, (metadata->>'meeting_summary_task_id'))
  where metadata ? 'meeting_summary_task_id';

-- Resolves a summary owner label to a tenant campaigner by email or full name.
create or replace function public.resolve_meeting_summary_task_campaigner(
  p_tenant_id uuid,
  p_owner text
)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select c.id
    from public.campaigners c
   where c.tenant_id = p_tenant_id
     and c.active
     and nullif(btrim(p_owner), '') is not null
     and (
       (p_owner ~ '@'
        and nullif(lower(btrim(c.email)), '') = lower(btrim(p_owner)))
       or (
         p_owner !~ '@'
         and lower(btrim(c.full_name)) = lower(btrim(p_owner))
       )
     )
   order by
     case
       when p_owner ~ '@'
         and nullif(lower(btrim(c.email)), '') = lower(btrim(p_owner)) then 0
       else 1
     end,
     c.created_at
   limit 1;
$$;

revoke all on function public.resolve_meeting_summary_task_campaigner(uuid, text)
  from public, anon, authenticated;

-- Upserts one CRM task for a meeting_summary_tasks row when source is summary.
create or replace function public.sync_meeting_summary_task_to_tasks()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_agency_id uuid;
  v_campaigner_id uuid;
  v_task_id uuid;
  v_status public.task_status;
  v_metadata jsonb;
begin
  if new.source <> 'summary' then
    return new;
  end if;

  v_agency_id := coalesce(
    (select cl.agency_id
       from public.clients cl
      where cl.id = new.client_id
        and cl.tenant_id = new.tenant_id),
    (select r.agency_id
       from public.zoom_recordings r
      where r.id = new.recording_id
        and r.tenant_id = new.tenant_id)
  );

  if v_agency_id is null then
    raise notice 'sync_meeting_summary_task_to_tasks: skip % (no agency)', new.id;
    return new;
  end if;

  v_campaigner_id := public.resolve_meeting_summary_task_campaigner(new.tenant_id, new.owner);
  v_status := case
    when new.done_at is not null then 'done'::public.task_status
    else 'open'::public.task_status
  end;
  v_metadata := jsonb_build_object(
    'meeting_summary_task_id', new.id,
    'recording_id', new.recording_id,
    'source', 'meeting_summary'
  );

  select t.id
    into v_task_id
    from public.tasks t
   where t.tenant_id = new.tenant_id
     and t.metadata->>'meeting_summary_task_id' = new.id::text;

  if v_task_id is null then
    insert into public.tasks (
      tenant_id,
      agency_id,
      title,
      client_id,
      campaigner_id,
      due_date,
      status,
      metadata
    )
    values (
      new.tenant_id,
      v_agency_id,
      new.title,
      new.client_id,
      v_campaigner_id,
      new.due_date,
      v_status,
      v_metadata
    );
  else
    update public.tasks t
       set title = new.title,
           agency_id = v_agency_id,
           client_id = new.client_id,
           campaigner_id = v_campaigner_id,
           due_date = new.due_date,
           status = v_status,
           updated_at = now()
     where t.id = v_task_id
       and t.tenant_id = new.tenant_id;
  end if;

  return new;
end;
$$;

revoke all on function public.sync_meeting_summary_task_to_tasks()
  from public, anon, authenticated;

drop trigger if exists trg_sync_meeting_summary_task_to_tasks on public.meeting_summary_tasks;
create trigger trg_sync_meeting_summary_task_to_tasks
  after insert or update of title, client_id, owner, due_date, done_at, source
  on public.meeting_summary_tasks
  for each row execute function public.sync_meeting_summary_task_to_tasks();

-- Backfill: one CRM task per existing summary task; queues notifications on apply.
update public.meeting_summary_tasks m
   set title = m.title
 where m.source = 'summary';