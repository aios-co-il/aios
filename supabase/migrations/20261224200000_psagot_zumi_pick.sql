-- The owner's request (24.12): in the פ.ד פסגות org the chat showed Carmen's picture although
-- the assistant is named זומי. The pick was Carmen with the custom name "זומי", and a user's
-- pick wins over the org default (20261224180000). A pick of that shape in this org becomes the
-- built-in זומי, which has its own picture and name. Other picks and orgs stay as they are.
UPDATE public.carmen_persona_choices
SET persona_key = 'zumi', custom_display_name = NULL
WHERE tenant_id = 'ac7f9a3e-a042-4a64-afea-53e21a544d3d'
  AND persona_key = 'carmen'
  AND custom_display_name = 'זומי';
