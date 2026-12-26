-- The picture the live-voice page shows in the meeting is the same one the bot joined with
-- (the org's main character picture); dispatch stores it on the session for the page to read.
alter table public.meeting_bot_sessions
  add column voice_live_picture_b64 text;
