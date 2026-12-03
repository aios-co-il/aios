-- WA Gateway media bucket (media library uploads and QR images), replacing Manus storage.
--
-- Public read: the WhatsApp worker and message recipients fetch media by URL, as they did from
-- Manus storage. No storage.objects policies are added, so only the gateway server writes,
-- using the service role. The 500 MB limit matches the gateway's upload limit.

INSERT INTO storage.buckets (id, name, public, file_size_limit)
VALUES ('wa-gateway-media', 'wa-gateway-media', true, 524288000)
ON CONFLICT (id) DO NOTHING;
