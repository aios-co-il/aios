-- Live voice for the meeting bot (Recall): an org switch and per-session state.
-- No policy or grant changes: both tables keep their existing row security.
alter table public.tenants
  add column if not exists meeting_voice_enabled boolean not null default false;

alter table public.meeting_bot_sessions
  add column if not exists voice_mode text not null default 'off'
    check (voice_mode in ('off', 'turn', 'live')),
  add column if not exists voice_muted boolean not null default false,
  add column if not exists voice_reply_count integer not null default 0,
  add column if not exists voice_last_reply_at timestamptz;

comment on column public.tenants.meeting_voice_enabled is
  'Whether the org may start meeting bots that speak (default off).';
comment on column public.meeting_bot_sessions.voice_mode is
  'off = silent recorder; turn = answers when addressed; live = Output Media conversation.';
comment on column public.meeting_bot_sessions.voice_muted is
  'Set when someone tells the bot to stay quiet; cleared when asked to speak again.';
