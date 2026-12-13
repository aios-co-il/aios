-- Meeting summary share links and per-client meeting tasks (aios#1769).
-- A share link opens a public page with the short summary, the full summary
-- and the meeting's tasks; anyone holding the link can mark a task done or
-- add one. Tasks live in their own table, not in public.tasks, so a link
-- visitor never triggers task notifications or WhatsApp sends.

-- Lets the share and task rows point at (tenant_id, id), so a row can only
-- name a recording of its own tenant.
alter table public.zoom_recordings
  add constraint zoom_recordings_tenant_id_id_key unique (tenant_id, id);

create table if not exists public.meeting_summary_shares (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  recording_id uuid not null,
  share_token text not null default encode(extensions.gen_random_bytes(24), 'hex'),
  is_active boolean not null default true,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  constraint meeting_summary_shares_token_key unique (share_token),
  constraint meeting_summary_shares_tenant_recording_key unique (tenant_id, recording_id),
  constraint meeting_summary_shares_recording_fkey foreign key (tenant_id, recording_id)
    references public.zoom_recordings (tenant_id, id) on delete cascade
);

comment on table public.meeting_summary_shares is
  'One public share link per meeting recording; the public-meeting-summary function reads it by token.';

create table if not exists public.meeting_summary_tasks (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  recording_id uuid not null,
  client_id uuid references public.clients(id) on delete set null,
  title text not null check (char_length(title) between 1 and 300),
  owner text check (owner is null or char_length(owner) <= 120),
  due_date date,
  due_text text check (due_text is null or char_length(due_text) <= 120),
  source text not null default 'summary' check (source in ('summary', 'link', 'app')),
  done_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint meeting_summary_tasks_recording_title_key unique (tenant_id, recording_id, title),
  constraint meeting_summary_tasks_recording_fkey foreign key (tenant_id, recording_id)
    references public.zoom_recordings (tenant_id, id) on delete cascade
);

comment on table public.meeting_summary_tasks is
  'Tasks from a meeting summary or added through its share link, tied to the recording''s client.';

create index if not exists idx_meeting_summary_tasks_client
  on public.meeting_summary_tasks (tenant_id, client_id)
  where client_id is not null;

alter table public.meeting_summary_shares enable row level security;
alter table public.meeting_summary_tasks enable row level security;

-- Members of the tenant (or a super admin) manage the tenant's share links.
create policy meeting_summary_shares_tenant_access
  on public.meeting_summary_shares to authenticated
  using (tenant_id in (select tu.tenant_id from public.tenant_users tu where tu.user_id = auth.uid())
         or public.is_super_admin(auth.uid()))
  with check (tenant_id in (select tu.tenant_id from public.tenant_users tu where tu.user_id = auth.uid())
              or public.is_super_admin(auth.uid()));

-- Members of the tenant (or a super admin) read and edit the tenant's meeting tasks.
create policy meeting_summary_tasks_tenant_access
  on public.meeting_summary_tasks to authenticated
  using (tenant_id in (select tu.tenant_id from public.tenant_users tu where tu.user_id = auth.uid())
         or public.is_super_admin(auth.uid()))
  with check (tenant_id in (select tu.tenant_id from public.tenant_users tu where tu.user_id = auth.uid())
              or public.is_super_admin(auth.uid()));

revoke all on public.meeting_summary_shares from anon;
revoke all on public.meeting_summary_tasks from anon;
-- RLS does not filter these, so signed-in clients never get them.
revoke truncate, references, trigger on public.meeting_summary_shares from authenticated;
revoke truncate, references, trigger on public.meeting_summary_tasks from authenticated;

-- Guards tasks a person adds (link or app): at most 200 tasks per meeting,
-- and at most 20 link tasks per meeting in 10 minutes. Summary tasks skip it,
-- so saving a summary never fails here. The per-recording lock makes
-- concurrent inserts count one after another.
create or replace function public.guard_meeting_summary_task_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.source = 'summary' then
    return new;
  end if;

  perform pg_advisory_xact_lock(hashtextextended(new.recording_id::text, 0));

  if (select count(*) from public.meeting_summary_tasks t
       where t.tenant_id = new.tenant_id and t.recording_id = new.recording_id) >= 200 then
    raise exception 'meeting_tasks_limit' using errcode = 'P0001';
  end if;

  if new.source = 'link' and (select count(*) from public.meeting_summary_tasks t
       where t.tenant_id = new.tenant_id and t.recording_id = new.recording_id
         and t.source = 'link' and t.created_at > now() - interval '10 minutes') >= 20 then
    raise exception 'meeting_tasks_rate_limit' using errcode = 'P0001';
  end if;

  return new;
end;
$$;

revoke all on function public.guard_meeting_summary_task_insert() from public, anon, authenticated;

drop trigger if exists trg_guard_meeting_summary_task_insert on public.meeting_summary_tasks;
create trigger trg_guard_meeting_summary_task_insert
  before insert on public.meeting_summary_tasks
  for each row execute function public.guard_meeting_summary_task_insert();

-- Copies a recording's summary tasks into meeting_summary_tasks (new titles
-- only, so a re-summary keeps done marks and link-added tasks) and keeps the
-- tasks' client in step with the recording's client.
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
      on conflict (tenant_id, recording_id, title) do nothing;
    end if;
  end if;

  return new;
end;
$$;

revoke all on function public.sync_meeting_summary_tasks() from public, anon, authenticated;

drop trigger if exists trg_sync_meeting_summary_tasks on public.zoom_recordings;
create trigger trg_sync_meeting_summary_tasks
  after insert or update of summary_tasks, client_id on public.zoom_recordings
  for each row execute function public.sync_meeting_summary_tasks();

-- Backfill: recordings summarized before this migration get their tasks once.
insert into public.meeting_summary_tasks
  (tenant_id, recording_id, client_id, title, owner, due_date, due_text, source)
select r.tenant_id, r.id, r.client_id,
       left(btrim(item->>'title'), 300),
       left(nullif(btrim(item->>'owner'), ''), 120),
       case when (item->>'due_date') ~ '^\d{4}-\d{2}-\d{2}$'
            then (item->>'due_date')::date end,
       left(nullif(btrim(item->>'due_text'), ''), 120),
       'summary'
  from public.zoom_recordings r
  cross join lateral jsonb_array_elements(r.summary_tasks) as item
 where jsonb_typeof(r.summary_tasks) = 'array'
   and jsonb_typeof(item) = 'object'
   and coalesce(btrim(item->>'title'), '') <> ''
on conflict (tenant_id, recording_id, title) do nothing;
