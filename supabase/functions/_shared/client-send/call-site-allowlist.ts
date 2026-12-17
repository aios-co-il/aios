// The lists call-sites.test.ts checks the edge functions against (AIO-261),
// generated from the scan's first run. Every provider sender is guarded,
// person-only, or a known bypass naming the issue that guards it. The bypass
// and unstamped lists may only shrink. Paths are relative to
// supabase/functions.

/** The issues that empty these lists. */
export const FOLLOW_UPS = [
  "AIO-261(b)",
  "AIO-246",
  "AIO-248",
  "AIO-267",
] as const;

export type FollowUp = (typeof FOLLOW_UPS)[number];

/** The issue that fixes the entry, then why it is listed. */
export type FollowUpNote = `${FollowUp} ${string}`;

/**
 * `in_file`: the guard call comes before the file's first provider call.
 * `proof`: the folder calls the guard; that test shows it runs first.
 */
export type GuardCheck = "in_file" | { proof: string };

export type CallSiteLists = {
  guarded: Record<string, GuardCheck>;
  personOnly: Record<string, string>;
  bypasses: Record<string, FollowUpNote>;
  unstampedCallers: Record<string, FollowUpNote>;
};

export const GUARDED_SENDERS: CallSiteLists["guarded"] = {
  "send-green-api-message/send/green-send.ts": {
    proof: "send-green-api-message/index.test.ts",
  },
  "send-manus-wa-message/gateway-resolve.ts": {
    proof: "send-manus-wa-message/gateway-config.test.ts",
  },
  "send-meta-whatsapp-message/send/post-message.ts": {
    proof: "send-meta-whatsapp-message/index.test.ts",
  },
  "send-manus-wa-file/gateway.ts": {
    proof: "send-manus-wa-file/handler.test.ts",
  },
  "send-green-api-file/send/green-upload.ts": {
    proof: "send-green-api-file/send/prepare.test.ts",
  },
  "send-green-api-file/send/green-url-send.ts": {
    proof: "send-green-api-file/send/prepare.test.ts",
  },
};

/** User JWT only: a signed-in person picks the recipient. */
export const PERSON_ONLY_SENDERS: CallSiteLists["personOnly"] = {
  "add-calendar-event/google-event.ts": "the calendar form picks the attendees",
  "add-manychat-tag/index.ts": "a person tags one subscriber",
  "gmail-api/index.ts": "the person's own Gmail",
  "invite-user/index.ts": "an owner invites a team member",
  "send-chat-message/manychat/send-text.ts": "the chat screen",
  "send-meeting-notification/manychat-flow.ts":
    "a person triggers one ManyChat flow",
};

export const KNOWN_BYPASSES: CallSiteLists["bypasses"] = {
  "broadcast-dispatch/send/green-image.ts": "AIO-261(b) Green API images",
  "manage-manus-wa/index.ts": "AIO-261(b) send_message, after AIO-229",
  "notify-team-message/send/green-sender.ts":
    "AIO-261(b) staff notices, override phones",
  "scheduled-report-worker/email-channel.ts": "AIO-261(b) report emails",
  "send-manus-wa-voice/index.ts": "AIO-246 no caller or tenant check yet",
  "send-resend-email/index.ts": "AIO-246 no caller or tenant check yet",
  "telegram-send/index.ts": "AIO-246 no caller or tenant check yet",
  "_shared/calendar-conference/google-event.mjs":
    "AIO-248 Carmen's calendar invites, moved from _shared/calendar-conference.mjs",
  "_shared/calendar-conference.ts":
    "AIO-248 Carmen's calendar notification parameters",
  "_shared/signature/resend.ts": "AIO-267 signature emails, automations",
  "_shared/user-invite/invitation-email.ts":
    "AIO-246 org invite emails via Resend, shared by invite-user and create-org-for-client",
  "_shared/wa-gateway/send-text.ts":
    "AIO-267 Manus text send for automation steps, same as trigger-automation",
  "auto-sync-new-lead/subscriber-update.ts":
    "AIO-267 ManyChat flow per new lead, moved from auto-sync-new-lead/index.ts",
  "bulk-sync-leads-to-manychat/tag-lead.ts":
    "AIO-267 ManyChat tags for leads, moved from bulk-sync-leads-to-manychat/index.ts",
  "resync-all-leads-to-manychat/tag-lead.ts":
    "AIO-267 ManyChat tags for leads, moved from resync-all-leads-to-manychat/index.ts",
  "run-sync-job/manychat/write.ts":
    "AIO-267 ManyChat tags from a background job, moved from run-sync-job/index.ts",
  "trigger-automation/campaigner/send.ts":
    "AIO-267 Green API staff messages to campaigners, moved from trigger-automation/index.ts",
  "trigger-automation/telegram/send.ts":
    "AIO-267 Telegram flow step, moved from trigger-automation/index.ts",
  "trigger-automation/manychat/lead-subscriber/tag.ts":
    "AIO-267 ManyChat tag for the create-subscriber step, moved from trigger-automation/index.ts",
  "trigger-automation/manychat/send-whatsapp/deliver.ts":
    "AIO-267 ManyChat sendFlow delivery, moved from trigger-automation/index.ts",
  "trigger-automation/manychat/tags.ts":
    "AIO-267 ManyChat tag re-trigger, moved from trigger-automation/index.ts",
  "trigger-automation/whatsapp/single-send.ts":
    "AIO-267 Green API and Manus single-chat sends, moved from trigger-automation/index.ts",
  "trigger-automation/whatsapp/send-message.ts":
    "AIO-267 Green API sends, moved from trigger-automation/index.ts",
};

/**
 * Files with a call of a guarded sender that names no sendKind, so it is
 * observed. Checked per call (call-site-stamps.ts): a file listed here may
 * also hold stamped calls.
 */
export const KNOWN_UNSTAMPED_CALLERS: CallSiteLists["unstampedCallers"] = {
  "test-campaign-monitor/index.ts": "AIO-261(b) staff_alert",
  "carmen-activate-phone/index.ts": "AIO-248 carmen with its activation ref",
  "carmen-introduce-group/index.ts": "AIO-248 activation codes, as carmen",
  "manus-wa-webhook/index.ts": "AIO-248 activation confirmations and acks",
  "run-ai-agent/executors/send-message.ts":
    "AIO-248 send_message, no sendKind yet",
  "_shared/crm-whatsapp-send.ts": "AIO-267 automation with its id",
  "meta-whatsapp-warm/campaign/send-recipient.ts":
    "AIO-267 warm replies skip clients",
  "meta-whatsapp-webhook/messages/warm-thanks.ts":
    "AIO-267 the warm opt-in thanks reply",
  "trigger-automation/executors/meta-whatsapp.ts":
    "AIO-267 Meta step, stamped only for a client",
};

export const CALL_SITE_LISTS: CallSiteLists = {
  guarded: GUARDED_SENDERS,
  personOnly: PERSON_ONLY_SENDERS,
  bypasses: KNOWN_BYPASSES,
  unstampedCallers: KNOWN_UNSTAMPED_CALLERS,
};
