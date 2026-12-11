// Readies one number for AIOS: registers it for Cloud API when it needs it,
// and asks Meta to sync a coexistence number's contacts and history.
import { graphPost } from "../graph/graph-api.ts";
import type { MetaPhone } from "../graph/phone-numbers.ts";
import { messageOf, reply } from "../respond.ts";

export type PhoneSetup = {
  token: string;
  graphVersion: string;
  pin: string;
  warnings: Array<string>;
};

export type ReadyPhone = {
  coexistence: boolean;
  alreadyOnCloud: boolean;
  contactsSyncRequestId: string | null;
  historySyncRequestId: string | null;
};

/** The number's state once ready, or the refusal to send (no PIN). */
export async function readyPhone(
  phone: MetaPhone,
  setup: PhoneSetup,
): Promise<ReadyPhone | Response> {
  // Meta's is_on_biz_app is authoritative: a number still used in the
  // WhatsApp Business app must not be re-registered for Cloud API.
  const coexistence = phone.is_on_biz_app === true;
  // A number already on Cloud API (e.g. hosted through another provider such
  // as ManyChat) is registered once, WABA-wide. Re-running /register would
  // reset its two-step PIN and can break the other provider, so any app with
  // WABA access simply sends without re-registering.
  const platform = String(phone.platform_type ?? "").toUpperCase();
  const alreadyOnCloud = platform === "CLOUD_API";
  // Coexistence on Cloud API must not be re-registered, but On-Premise numbers
  // still need a one-time Cloud API registration before templates/messaging work.
  if (!alreadyOnCloud && (!coexistence || platform === "ON_PREMISE")) {
    if (!/^\d{6}$/.test(setup.pin)) {
      return reply(
        {
          error: `המספר ${phone.display_phone_number ?? phone.id} דורש רישום ל-Cloud API. הזינו PIN בן 6 ספרות.`,
          code: "pin_required_for_registration",
        },
        400,
      );
    }
    await register(phone, setup);
  }
  const syncs = coexistence
    ? await requestSyncs(phone, setup)
    : { contacts: null, history: null };
  return {
    coexistence,
    alreadyOnCloud,
    contactsSyncRequestId: syncs.contacts,
    historySyncRequestId: syncs.history,
  };
}

/** Registers the number; an already registered one is a warning, not a failure. */
async function register(phone: MetaPhone, setup: PhoneSetup) {
  try {
    await graphPost(
      `${phone.id}/register`,
      setup.token,
      { messaging_product: "whatsapp", pin: setup.pin },
      setup.graphVersion,
    );
  } catch (error) {
    const message = messageOf(error, "");
    if (!/already|registered/i.test(message)) {
      throw error;
    }
    setup.warnings.push(
      `${phone.display_phone_number || phone.id}: ${message}`,
    );
  }
}

/** Asks for the contacts then the history sync; a failure is a warning. */
async function requestSyncs(
  phone: MetaPhone,
  setup: PhoneSetup,
): Promise<{ contacts: string | null; history: string | null }> {
  const ids: { contacts: string | null; history: string | null } = {
    contacts: null,
    history: null,
  };
  for (const syncType of ["smb_app_state_sync", "history"]) {
    try {
      const sync = await graphPost<{ request_id?: string }>(
        `${phone.id}/smb_app_data`,
        setup.token,
        { messaging_product: "whatsapp", sync_type: syncType },
        setup.graphVersion,
      );
      ids[syncType === "history" ? "history" : "contacts"] =
        sync.request_id ?? null;
    } catch (error) {
      setup.warnings.push(
        `${phone.display_phone_number || phone.id}: ${syncType} sync failed: ${messageOf(error, "unknown error")}`,
      );
    }
  }
  return ids;
}
