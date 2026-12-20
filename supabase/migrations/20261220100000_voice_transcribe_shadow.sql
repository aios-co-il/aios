-- Shadow run of a second speech-to-text model on WhatsApp voice notes (knowledge-hub
-- hebrew-voiceover experiment). Written only when the edge secret
-- VOICE_TRANSCRIBE_SHADOW_MODEL is set; read by the team to compare models before any
-- switch. Service role only: RLS on, no policies. Drop the table when the test ends.
create table if not exists public.voice_transcribe_shadow (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  provider_message_id text,
  model text not null,
  whisper_text text,
  shadow_text text,
  shadow_error text,
  whisper_ms integer,
  shadow_ms integer,
  created_at timestamptz not null default now()
);

alter table public.voice_transcribe_shadow enable row level security;
revoke all on public.voice_transcribe_shadow from anon, authenticated;
create index if not exists voice_transcribe_shadow_tenant_created
  on public.voice_transcribe_shadow (tenant_id, created_at desc);
