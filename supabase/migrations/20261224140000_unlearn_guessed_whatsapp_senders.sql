-- Before this release the WhatsApp webhook filed a sender whose number WhatsApp hid
-- under the only phone Carmen was allowed to answer, and remembered that guess in
-- wa_lid_map with source 'single_allowed_phone'. The webhook no longer guesses, so:
-- 1. give the messages filed under a guess their own chat again, under the hidden id;
-- 2. forget the guesses. A sender is learned again from a payload that names the phone.
UPDATE public.chat_messages AS m
SET sender_phone = g.lid
FROM public.wa_lid_map AS g
WHERE g.source = 'single_allowed_phone'
  AND m.provider = 'manus_wa'
  AND m.direction = 'inbound'
  AND m.group_id IS NULL
  AND m.sender_phone = g.phone
  AND m.raw_provider_data ->> 'senderLid' = g.lid;

DELETE FROM public.wa_lid_map
WHERE source = 'single_allowed_phone';
