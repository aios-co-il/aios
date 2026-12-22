-- Report pictures (render-worker kind report_shot): the scheduled-report
-- worker queues a marketing_runs row for a report's share link, the render
-- worker photographs it and stores a JPEG in the private report-shots bucket.
-- A report picture belongs to no work item or stage, so those two columns may
-- be empty for that kind only; every Video Studio kind still needs both.

ALTER TABLE public.marketing_runs DROP CONSTRAINT IF EXISTS marketing_runs_kind_check;
ALTER TABLE public.marketing_runs ADD CONSTRAINT marketing_runs_kind_check CHECK (
  kind IS NULL
  OR kind = ANY (ARRAY['still', 'clip', 'voice', 'music', 'render', 'reference_analysis', 'lipsync', 'report_shot'])
);

ALTER TABLE public.marketing_runs ALTER COLUMN item_id DROP NOT NULL;
ALTER TABLE public.marketing_runs ALTER COLUMN stage_id DROP NOT NULL;

ALTER TABLE public.marketing_runs DROP CONSTRAINT IF EXISTS marketing_runs_item_stage_required;
ALTER TABLE public.marketing_runs ADD CONSTRAINT marketing_runs_item_stage_required CHECK (
  kind IS NOT DISTINCT FROM 'report_shot'
  OR (item_id IS NOT NULL AND stage_id IS NOT NULL)
);

-- One JPEG per run in the tenant's folder, read only through signed URLs that
-- the report send hands to the WhatsApp line. No policy: service role only.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('report-shots', 'report-shots', false, 10485760, ARRAY['image/jpeg'])
ON CONFLICT (id) DO NOTHING;
