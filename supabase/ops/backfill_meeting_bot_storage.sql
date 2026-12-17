-- =============================================================================
-- DO NOT RUN without David's explicit approval. Staging verification first.
-- Read-only discovery and commented update templates for meeting-bot recordings
-- that never received zoom_recordings.file_path (Recall URL only).
-- Not for Production until reviewed on Staging. This script is not a migration.
-- =============================================================================

-- Replace with one tenant at a time.
-- \set tenant_id '00000000-0000-0000-0000-000000000000'

-- 1) Candidates: meeting-bot rows still on Recall, with a linked session.
SELECT
  zr.id AS recording_id,
  zr.tenant_id,
  zr.meeting_id AS recall_bot_id,
  zr.meeting_topic,
  zr.start_time,
  zr.recording_url,
  mbs.id AS session_id,
  mbs.status AS session_status,
  mbs.status_detail,
  mbs.video_store_attempts,
  mbs.video_store_failed_at
FROM public.zoom_recordings zr
JOIN public.meeting_bot_sessions mbs
  ON mbs.zoom_recording_id = zr.id
 AND mbs.tenant_id = zr.tenant_id
WHERE zr.source = 'meeting_bot'
  AND zr.file_path IS NULL
  -- AND zr.tenant_id = :'tenant_id'
ORDER BY zr.start_time DESC NULLS LAST
LIMIT 200;

-- 2) Count per tenant (paste into a spreadsheet before any write).
SELECT
  zr.tenant_id,
  count(*) AS recordings_missing_storage
FROM public.zoom_recordings zr
WHERE zr.source = 'meeting_bot'
  AND zr.file_path IS NULL
GROUP BY zr.tenant_id
ORDER BY recordings_missing_storage DESC;

-- 3) OPTIONAL (commented): mark sessions for reconcile to re-queue store-video.
-- Run only after counting (2) and only for rows in (1). One tenant per batch.
/*
UPDATE public.meeting_bot_sessions mbs
SET
  status = 'done',
  status_detail = 'awaiting_video',
  video_store_failed_at = NULL,
  updated_at = now()
FROM public.zoom_recordings zr
WHERE mbs.zoom_recording_id = zr.id
  AND mbs.tenant_id = zr.tenant_id
  AND zr.source = 'meeting_bot'
  AND zr.file_path IS NULL
  AND zr.tenant_id = :'tenant_id'
  AND mbs.external_bot_id IS NOT NULL;
*/

-- 4) OPTIONAL (commented): prefix summary_md with the stable app playback link
-- after file_path is backfilled. Requires tenant slug and APP origin you intend.
/*
WITH slugs AS (
  SELECT id, slug FROM public.tenants WHERE id = :'tenant_id'
)
UPDATE public.zoom_recordings zr
-- Use the tenant's allowed APP_URL / staging origin; never hardcode Production.
SET summary_md = '[▶ הקלטת הפגישה]('
  || :'app_origin'
  || '/t/' || (SELECT slug FROM slugs)
  || '/recordings?recording='
  || zr.id::text
  || ')' || E'\n\n' || zr.summary_md
FROM slugs
WHERE zr.tenant_id = slugs.id
  AND zr.source = 'meeting_bot'
  AND zr.file_path IS NOT NULL
  AND zr.summary_md IS NOT NULL
  AND btrim(zr.summary_md) <> ''
  AND zr.summary_md NOT LIKE '%/recordings?recording=%';
*/