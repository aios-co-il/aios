-- The private bucket of report pictures (render-worker kind report_shot): one
-- JPEG per run in the tenant's folder, read only through signed URLs that the
-- report send hands to the WhatsApp line. No policy is added, so only the
-- service role reads or writes it.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('report-shots', 'report-shots', false, 10485760, ARRAY['image/jpeg'])
ON CONFLICT (id) DO NOTHING;
