-- The org's meeting transcription engine, and the transcripts each engine wrote.
--
-- tenant_transcription_settings: no row means `recall`, the transcript the
-- meeting bot brings, so nothing changes for any org until an owner picks another
-- engine. Members read it; owners (carmen_manager_is_owner) write it.
--
-- recording_transcripts: one row per recording and engine, so transcripts can be
-- compared and the original is never lost. Whoever can see the recording reads
-- them; only the service role writes.
--
-- Triggers fired: the updated_at triggers below, on the new tables only. No
-- existing table, policy or grant changes, and no data is written.

create table if not exists public.tenant_transcription_settings (
  tenant_id uuid primary key references public.tenants (id) on delete cascade,
  engine text not null default 'recall'
    check (engine in ('recall', 'elevenlabs', 'openai')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.tenant_transcription_settings is
  'Per-org engine for new meeting transcripts. No row = recall (the meeting bot''s own transcript).';

create table if not exists public.recording_transcripts (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants (id) on delete cascade,
  recording_id uuid not null references public.zoom_recordings (id) on delete cascade,
  engine text not null check (engine in ('original', 'elevenlabs', 'openai')),
  status text not null default 'completed'
    check (status in ('processing', 'completed', 'failed')),
  model text,
  transcript text,
  audio_seconds integer,
  cost_usd numeric(10, 4),
  error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id, recording_id, engine)
);

comment on table public.recording_transcripts is
  'Transcripts of a recording per engine; `original` is the one it had before the first engine ran.';

create index if not exists recording_transcripts_recording_idx
  on public.recording_transcripts (recording_id);

-- Keep updated_at current on every change.
drop trigger if exists trg_tenant_transcription_settings_updated_at
  on public.tenant_transcription_settings;
create trigger trg_tenant_transcription_settings_updated_at
  before update on public.tenant_transcription_settings
  for each row execute function public.update_updated_at_column();

drop trigger if exists trg_recording_transcripts_updated_at
  on public.recording_transcripts;
create trigger trg_recording_transcripts_updated_at
  before update on public.recording_transcripts
  for each row execute function public.update_updated_at_column();

alter table public.tenant_transcription_settings enable row level security;
alter table public.recording_transcripts enable row level security;

-- Members of the org, and super admins, read its engine.
drop policy if exists tenant_transcription_settings_select
  on public.tenant_transcription_settings;
create policy tenant_transcription_settings_select
  on public.tenant_transcription_settings
  for select to authenticated
  using (
    public.user_is_tenant_member(tenant_id)
    or public.is_super_admin((select auth.uid()))
  );

-- Owners of the org (or a super admin acting in it) save the engine the first time.
drop policy if exists tenant_transcription_settings_insert
  on public.tenant_transcription_settings;
create policy tenant_transcription_settings_insert
  on public.tenant_transcription_settings
  for insert to authenticated
  with check (public.carmen_manager_is_owner(tenant_id));

-- Owners of the org (or a super admin acting in it) change the engine.
drop policy if exists tenant_transcription_settings_update
  on public.tenant_transcription_settings;
create policy tenant_transcription_settings_update
  on public.tenant_transcription_settings
  for update to authenticated
  using (public.carmen_manager_is_owner(tenant_id))
  with check (public.carmen_manager_is_owner(tenant_id));

-- Whoever can see the recording (zoom_recordings' own policies) reads its transcripts.
drop policy if exists recording_transcripts_select on public.recording_transcripts;
create policy recording_transcripts_select
  on public.recording_transcripts
  for select to authenticated
  using (
    exists (
      select 1
      from public.zoom_recordings r
      where r.id = recording_transcripts.recording_id
        and r.tenant_id = recording_transcripts.tenant_id
    )
  );

-- authenticated is revoked first: the default privileges of the public schema give it every command.
revoke all on table public.tenant_transcription_settings from public, anon, authenticated;
grant select, insert, update on public.tenant_transcription_settings to authenticated;
grant all on public.tenant_transcription_settings to service_role;

revoke all on table public.recording_transcripts from public, anon, authenticated;
grant select on public.recording_transcripts to authenticated;
grant all on public.recording_transcripts to service_role;
