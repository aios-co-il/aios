-- Fluid live conversation in a meeting (Recall Output Media): the page the bot opens proves
-- itself with a per-session secret, stored only as a hash. Column only; no policy or grant changes.
alter table public.meeting_bot_sessions
  add column if not exists voice_live_token_hash text;

comment on column public.meeting_bot_sessions.voice_live_token_hash is
  'sha256 of the secret in the live page URL; meeting-live-session checks it. Null unless voice_mode is live.';
