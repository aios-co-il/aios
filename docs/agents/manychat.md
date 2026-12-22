# ManyChat subscriber sync

`supabase/functions/sync-manychat-subscribers/sync/subscriberFields.ts` owns provider scalar normalization (AIO-90). Finite numeric phones and subscriber IDs become text before the existing phone matching; malformed fields stay absent. Existing tenant filters and first-subscriber-per-phone selection remain in `sync/subscribers.ts`.

The numeric input regression is `sync/subscribers.numeric.test.ts`; the handler characterization also records the resulting calls and logs.
