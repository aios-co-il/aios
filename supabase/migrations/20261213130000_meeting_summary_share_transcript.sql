-- A meeting summary share link can also show the meeting's transcript; off unless the sharer turns it on.
alter table public.meeting_summary_shares
  add column if not exists include_transcript boolean not null default false;

comment on column public.meeting_summary_shares.include_transcript is
  'When true, the public-meeting-summary page also shows the recording''s transcript.';
