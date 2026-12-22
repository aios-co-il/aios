-- Meeting-summary tasks on the team task board (aios#1769).
--
-- 1. A re-summary refreshes a task's owner and due date, and replaces open tasks it no longer lists.
-- 2. Each summary task gets one row in public.tasks, tied to its client, and the two done marks
--    follow each other. Tasks added through a share link stay out of the board.
--
-- No notification is sent: created_by stays null (task-notification-worker is silent without a
-- giver) and every notification marker is set at insert. RLS and grants do not change.
-- Backfill: one board task per summary task that already exists.

alter table public.tasks
  add column if not exists meeting_summary_task_id uuid
    references public.meeting_summary_tasks (id) on delete set null;

comment on column public.tasks.meeting_summary_task_id is
  'The meeting-summary task this board task mirrors; null for every other task.';

create unique index if not exists tasks_meeting_summary_task_key
  on public.tasks (tenant_id, meeting_summary_task_id)
  where meeting_summary_task_id is not null;

-- Only the functions below tie a board task to a meeting task. A signed-in user's write keeps the
-- old link (none on insert), so nobody can close another meeting's task through a forged link.
create or replace function public.guard_task_meeting_summary_link()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user in ('authenticated', 'anon') then
    new.meeting_summary_task_id := case when TG_OP = 'UPDATE' then old.meeting_summary_task_id end;
  end if;
  return new;
end;
$$;

revoke all on function public.guard_task_meeting_summary_link() from public, anon, authenticated;

drop trigger if exists trg_guard_task_meeting_summary_link on public.tasks;
create trigger trg_guard_task_meeting_summary_link
  before insert or update of meeting_summary_task_id on public.tasks
  for each row execute function public.guard_task_meeting_summary_link();

-- The tenant's active team member whose email or full name is the summary's owner label; null
-- when none, or more than one, matches.
create or replace function public.meeting_summary_task_campaigner(p_tenant_id uuid, p_owner text)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select case when count(*) = 1 then (array_agg(c.id))[1] end
    from public.campaigners c
   where c.tenant_id = p_tenant_id
     and c.active
     and nullif(btrim(p_owner), '') is not null
     and lower(btrim(p_owner)) in (lower(btrim(c.full_name)), lower(btrim(c.email)));
$$;

revoke all on function public.meeting_summary_task_campaigner(uuid, text)
  from public, anon, authenticated;

-- The note a board task starts with: where it came from, and the owner and date as spoken.
create or replace function public.meeting_summary_task_note(p_owner text, p_due_text text)
returns text
language sql
immutable
set search_path = ''
as $$
  select concat_ws(E'\n', 'מתוך סיכום פגישה',
    'אחראי לפי הסיכום: ' || p_owner, 'מועד לפי הסיכום: ' || p_due_text);
$$;

revoke all on function public.meeting_summary_task_note(text, text)
  from public, anon, authenticated;

-- Copies a recording's summary tasks into meeting_summary_tasks and keeps their client in step.
-- A re-summary updates a task with the same title, keeps done marks and link tasks, and drops open
-- summary tasks it no longer lists, unless someone already changed the task on the board.
create or replace function public.sync_meeting_summary_tasks()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_titles text[];
begin
  if TG_OP = 'UPDATE' and new.client_id is distinct from old.client_id then
    update public.meeting_summary_tasks t
       set client_id = new.client_id, updated_at = now()
     where t.tenant_id = new.tenant_id and t.recording_id = new.id;
  end if;

  if (TG_OP = 'INSERT' or new.summary_tasks is distinct from old.summary_tasks)
     and jsonb_typeof(new.summary_tasks) = 'array' then
    -- distinct on: one insert may not update the same title twice.
    insert into public.meeting_summary_tasks
      (tenant_id, recording_id, client_id, title, owner, due_date, due_text, source)
    select distinct on (left(btrim(item->>'title'), 300))
           new.tenant_id, new.id, new.client_id,
           left(btrim(item->>'title'), 300),
           left(nullif(btrim(item->>'owner'), ''), 120),
           case when (item->>'due_date') ~ '^\d{4}-\d{2}-\d{2}$'
                then (item->>'due_date')::date end,
           left(nullif(btrim(item->>'due_text'), ''), 120),
           'summary'
      from jsonb_array_elements(new.summary_tasks) with ordinality as listed(item, position)
     where jsonb_typeof(item) = 'object'
       and coalesce(btrim(item->>'title'), '') <> ''
     order by left(btrim(item->>'title'), 300), position
    on conflict (tenant_id, recording_id, title) do update
       set owner = excluded.owner,
           due_date = excluded.due_date,
           due_text = excluded.due_text,
           updated_at = now()
     where public.meeting_summary_tasks.source = 'summary';

    select array_agg(left(btrim(item->>'title'), 300)) into v_titles
      from jsonb_array_elements(new.summary_tasks) as item
     where jsonb_typeof(item) = 'object'
       and coalesce(btrim(item->>'title'), '') <> '';

    -- An empty list means the tasks could not be read, so nothing is dropped then.
    if TG_OP = 'UPDATE' and v_titles is not null then
      -- Locked first, so a checklist item, collaborator or update being added is seen below.
      perform 1
         from public.tasks b
         join public.meeting_summary_tasks t
           on t.tenant_id = b.tenant_id and t.id = b.meeting_summary_task_id
        where t.tenant_id = new.tenant_id and t.recording_id = new.id
          for update of b;

      delete from public.tasks b
       using public.meeting_summary_tasks t
       where t.tenant_id = new.tenant_id and t.recording_id = new.id
         and t.source = 'summary' and t.done_at is null and t.title <> all (v_titles)
         and b.tenant_id = t.tenant_id and b.meeting_summary_task_id = t.id
         -- Only a board task nobody edited or worked on.
         and b.status = 'open' and b.title = t.title and b.priority = 5
         and b.attachments = '[]'::jsonb and b.due_time is null
         and b.duration_minutes is not distinct from 30
         and b.due_date is not distinct from t.due_date
         and b.notes is not distinct from public.meeting_summary_task_note(t.owner, t.due_text)
         and b.campaigner_id is not distinct from
             public.meeting_summary_task_campaigner(t.tenant_id, t.owner)
         and not exists (select 1 from public.task_checklist_items i where i.task_id = b.id)
         and not exists (select 1 from public.task_collaborators c where c.task_id = b.id)
         and not exists (select 1 from public.task_updates u where u.task_id = b.id);

      delete from public.meeting_summary_tasks t
       where t.tenant_id = new.tenant_id and t.recording_id = new.id
         and t.source = 'summary' and t.done_at is null and t.title <> all (v_titles)
         and not exists (select 1 from public.tasks b
                          where b.tenant_id = t.tenant_id and b.meeting_summary_task_id = t.id);
    end if;
  end if;

  return new;
end;
$$;

revoke all on function public.sync_meeting_summary_tasks() from public, anon, authenticated;

-- Adds the board task of one summary task, silently. Skips a task with no agency to file it under
-- and one already on the board.
create or replace function public.add_meeting_summary_task_to_board(
  p_task public.meeting_summary_tasks
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_agency_id uuid;
  v_campaigner_id uuid := public.meeting_summary_task_campaigner(p_task.tenant_id, p_task.owner);
begin
  select coalesce(cl.agency_id, r.agency_id) into v_agency_id
    from public.zoom_recordings r
    left join public.clients cl
      on cl.id = p_task.client_id and cl.tenant_id = p_task.tenant_id
   where r.id = p_task.recording_id and r.tenant_id = p_task.tenant_id;

  if v_agency_id is null then
    raise notice 'meeting summary task % has no agency; not added to the board', p_task.id;
    return;
  end if;

  insert into public.tasks
    (tenant_id, agency_id, client_id, campaigner_id, title, due_date, status, notes,
     meeting_summary_task_id, created_by,
     assignment_notification_sent_at, high_priority_reminder_sent_at,
     high_priority_creator_notified_at, completion_creator_notified_at,
     overdue_notified_at, overdue_creator_notified_at)
  values
    (p_task.tenant_id, v_agency_id, p_task.client_id, v_campaigner_id, p_task.title,
     p_task.due_date,
     case when p_task.done_at is null then 'open' else 'done' end::public.task_status,
     public.meeting_summary_task_note(p_task.owner, p_task.due_text),
     p_task.id, null, now(), now(), now(), now(), now(), now())
  on conflict (tenant_id, meeting_summary_task_id)
    where meeting_summary_task_id is not null do nothing;
end;
$$;

revoke all on function public.add_meeting_summary_task_to_board(public.meeting_summary_tasks)
  from public, anon, authenticated;

-- Mirrors a summary task to the board: a new task is added, and a later change copies only the
-- fields that changed, so edits made on the board, a chosen assignee included, stay.
create or replace function public.sync_meeting_summary_task_to_board()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.source <> 'summary' then
    return null;
  end if;

  if TG_OP = 'INSERT' then
    perform public.add_meeting_summary_task_to_board(new);
    return null;
  end if;

  -- A user's own edit of a meeting task moves only the done mark: the board's rules decide who may
  -- change the rest of a board task. A re-summary or a new client reaches here through the recording.
  if auth.uid() is not null and pg_trigger_depth() = 1 then
    new.title := old.title;
    new.client_id := old.client_id;
    new.owner := old.owner;
    new.due_date := old.due_date;
    new.due_text := old.due_text;
  end if;

  update public.tasks b
     set title = case when new.title is distinct from old.title then new.title else b.title end,
         client_id = case when new.client_id is distinct from old.client_id
                          then new.client_id else b.client_id end,
         agency_id = case when new.client_id is distinct from old.client_id
                          then coalesce((select cl.agency_id from public.clients cl
                                          where cl.id = new.client_id
                                            and cl.tenant_id = new.tenant_id), b.agency_id)
                          else b.agency_id end,
         campaigner_id = case when new.owner is distinct from old.owner
                               and b.campaigner_id is not distinct from
                                   public.meeting_summary_task_campaigner(old.tenant_id, old.owner)
                              then public.meeting_summary_task_campaigner(new.tenant_id, new.owner)
                              else b.campaigner_id end,
         due_date = case when new.due_date is distinct from old.due_date
                         then new.due_date else b.due_date end,
         notes = case when b.notes = public.meeting_summary_task_note(old.owner, old.due_text)
                      then public.meeting_summary_task_note(new.owner, new.due_text)
                      else b.notes end,
         status = case when (new.done_at is null) = (old.done_at is null) then b.status
                       when new.done_at is null then 'open'::public.task_status
                       else 'done'::public.task_status end
   where b.tenant_id = new.tenant_id
     and b.meeting_summary_task_id = new.id
     and (new.title, new.client_id, new.owner, new.due_date, new.due_text, new.done_at is null)
         is distinct from
         (old.title, old.client_id, old.owner, old.due_date, old.due_text, old.done_at is null);

  -- A task skipped for having no agency is added once its recording gets a client.
  if old.client_id is null and new.client_id is not null then
    perform public.add_meeting_summary_task_to_board(new);
  end if;
  return null;
end;
$$;

revoke all on function public.sync_meeting_summary_task_to_board()
  from public, anon, authenticated;

drop trigger if exists trg_sync_meeting_summary_task_to_board on public.meeting_summary_tasks;
create trigger trg_sync_meeting_summary_task_to_board
  after insert or update of title, client_id, owner, due_date, due_text, done_at
  on public.meeting_summary_tasks
  for each row execute function public.sync_meeting_summary_task_to_board();

-- Copies a board task's done mark back to its meeting task, so the share page and the client's
-- meeting show it too.
create or replace function public.sync_board_done_to_meeting_summary_task()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.meeting_summary_tasks t
     set done_at = case when new.status = 'done' then now() end, updated_at = now()
   where t.tenant_id = new.tenant_id
     and t.id = new.meeting_summary_task_id
     and (t.done_at is not null) is distinct from (new.status = 'done');
  return null;
end;
$$;

revoke all on function public.sync_board_done_to_meeting_summary_task()
  from public, anon, authenticated;

drop trigger if exists trg_sync_board_done_to_meeting_summary_task on public.tasks;
create trigger trg_sync_board_done_to_meeting_summary_task
  after update of status on public.tasks
  for each row
  when (new.meeting_summary_task_id is not null and new.status is distinct from old.status)
  execute function public.sync_board_done_to_meeting_summary_task();

-- Backfill: the summary tasks saved before this migration.
select public.add_meeting_summary_task_to_board(t)
  from public.meeting_summary_tasks t
 where t.source = 'summary';
