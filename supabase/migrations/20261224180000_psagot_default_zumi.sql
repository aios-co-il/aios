-- The owner's request (24.12): זומי is the default character of the פ.ד פסגות
-- org, for every user who has not picked one. The site draws it as the Mini Me
-- style in the זומי pack (carmen_minime_pack); the Android app reads the same
-- style row through carmen_org_avatar_style, whose "builtin" names the character.
-- A setting the org already has stays as it is (ON CONFLICT DO NOTHING), and an
-- environment without the org is left unchanged.
INSERT INTO public.tenant_settings (tenant_id, setting_key, setting_value)
SELECT t.id, s.setting_key, s.setting_value
FROM public.tenants t
CROSS JOIN (VALUES
  ('carmen_avatar_style', '{"style": "minime", "builtin": "zumi"}'::jsonb),
  ('carmen_minime_pack', '{"pack": "zumi"}'::jsonb)
) AS s(setting_key, setting_value)
WHERE t.id = 'ac7f9a3e-a042-4a64-afea-53e21a544d3d'
ON CONFLICT (tenant_id, setting_key) DO NOTHING;
