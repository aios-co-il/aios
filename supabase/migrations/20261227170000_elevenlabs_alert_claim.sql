-- One ElevenLabs credit alert per threshold and billing cycle: the health probe names both in
-- alert_type ("credit_80:2027-01-27") and its insert is the claim, so two overlapping runs
-- cannot both send. Other providers' alerts repeat by design and stay outside the index.
--
-- Rollback: DROP INDEX public.integration_alerts_log_elevenlabs_once;
CREATE UNIQUE INDEX IF NOT EXISTS integration_alerts_log_elevenlabs_once
  ON public.integration_alerts_log (tenant_id, provider, alert_type)
  WHERE provider = 'elevenlabs';
