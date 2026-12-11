-- aios#1769: a meeting summary has a short version for WhatsApp, the tasks
-- the meeting committed to, and the model that wrote it. Every summary that a
-- newer one replaces is kept, so a re-summary never loses the earlier text.
alter table public.zoom_recordings
  add column if not exists summary_short text,
  add column if not exists summary_tasks jsonb,
  add column if not exists summary_model text;

comment on column public.zoom_recordings.summary_short is
  'Short WhatsApp version of summary_md, written with it (aios#1769).';
comment on column public.zoom_recordings.summary_tasks is
  'Tasks the summary found: [{title, owner, due_date, due_text}] (aios#1769).';
comment on column public.zoom_recordings.summary_model is
  'Model that wrote summary_md, so a fallback model is visible (aios#1769).';

create table if not exists public.zoom_recording_summary_versions (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants (id) on delete cascade,
  recording_id uuid not null references public.zoom_recordings (id) on delete cascade,
  summary_md text not null,
  summary_short text,
  summary_tasks jsonb,
  summary_model text,
  summary_generated_at timestamptz,
  archived_at timestamptz not null default now()
);

comment on table public.zoom_recording_summary_versions is
  'Earlier summaries of a recording, kept when a newer summary replaces them (aios#1769).';

create index if not exists zoom_recording_summary_versions_recording_idx
  on public.zoom_recording_summary_versions (tenant_id, recording_id, archived_at desc);

alter table public.zoom_recording_summary_versions enable row level security;

-- Members of the recording's tenant read its earlier summaries; only the trigger writes them.
drop policy if exists "Users can view summary versions in their tenant"
  on public.zoom_recording_summary_versions;
create policy "Users can view summary versions in their tenant"
  on public.zoom_recording_summary_versions
  for select
  using (
    tenant_id = public.get_user_tenant_id(auth.uid())
    or public.is_super_admin(auth.uid())
  );

revoke insert, update, delete, truncate, references, trigger on public.zoom_recording_summary_versions from anon, authenticated;

-- Keeps the summary that an update replaces, before the new one is written.
create or replace function public.archive_replaced_recording_summary()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if TG_OP = 'UPDATE' then
    if old.summary_md is not null
      and btrim(old.summary_md) <> ''
      and new.summary_md is distinct from old.summary_md then
      insert into public.zoom_recording_summary_versions (
        tenant_id, recording_id, summary_md, summary_short, summary_tasks,
        summary_model, summary_generated_at
      ) values (
        old.tenant_id, old.id, old.summary_md, old.summary_short, old.summary_tasks,
        old.summary_model, old.summary_generated_at
      );
    end if;
  end if;
  return new;
end;
$$;

revoke all on function public.archive_replaced_recording_summary() from public, anon, authenticated;

drop trigger if exists zoom_recordings_archive_replaced_summary on public.zoom_recordings;

create trigger zoom_recordings_archive_replaced_summary
  before update of summary_md on public.zoom_recordings
  for each row
  execute function public.archive_replaced_recording_summary();
