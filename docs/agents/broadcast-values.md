# Stored broadcast values

`supabase/functions/broadcast-dispatch/send/recipient-vars.ts` prepares stored template variables for rendering (AIO-90). Strings retain their value, null becomes empty text and other stored JSON values become text. Array snapshots retain the existing fallback to the recipient fields.

`send/providerMessageId.ts` stringifies truthy provider identifiers. `send/green-image.ts` resolves the broadcast's already-authorized selected line, logs credential-query failures and refuses missing or malformed line settings before a provider send. The existing country-code fallback remains. Tests live beside these helpers and the dispatch send characterization covers their callers.
