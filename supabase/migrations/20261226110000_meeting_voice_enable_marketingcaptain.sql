-- Turns on the live meeting voice for the MarketingCaptain organization.
--
-- meeting_voice_enabled (20261224204000) is off for every organization by
-- default. The owner approved turning it on for his own organization only.
-- The row is matched by slug, so this changes nothing on a database that has
-- no such organization and touches exactly one row where it exists.

UPDATE public.tenants
SET meeting_voice_enabled = true
WHERE slug = 'marketingcaptain'
  AND meeting_voice_enabled IS DISTINCT FROM true;
