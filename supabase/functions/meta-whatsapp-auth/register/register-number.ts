// Registers one number for Cloud API with its two-step PIN, explains Meta's
// refusals, and saves the number's state on the line.
import { graphJson, graphPost, metaErrorOf } from "../graph/graph-api.ts";
import { PHONE_FIELDS, type MetaPhone } from "../graph/phone-numbers.ts";
import { messageOf, reply } from "../respond.ts";
import type { Json } from "../../_shared/database.types.ts";
import type { AuthCall } from "../request/auth-call.ts";

export const SMB_COEXISTENCE_REGISTER_GUIDANCE =
  "מספר SMB/Coexistence (WhatsApp Business App) — Meta לא מאפשרת רישום Cloud API דרך PIN. " +
  "נסו: (1) חיבור Coexistence דרך Embedded Signup + סריקת QR בטלפון, " +
  "(2) הפעלת Inbox ב-Meta Business Suite, " +
  "(3) יצירת תבניות ב-WhatsApp Manager, " +
  "(4) פנייה לתמיכת Meta אם platform_type נשאר ON_PREMISE.";

export type LineSettings = { [key: string]: Json | undefined };

export type Registration = {
  integrationId: string;
  settings: LineSettings;
  phoneNumberId: string;
  token: string;
  pin: string;
};

/** Registers the number unless it is on Cloud API or the Business app. */
export async function registerNumber(
  call: AuthCall,
  reg: Registration,
): Promise<Response> {
  const graphVersion = call.app.graphVersion;
  /** The number's current state on Meta. */
  function fetchPhone() {
    return graphJson<MetaPhone>(
      `${reg.phoneNumberId}?fields=${PHONE_FIELDS}`,
      reg.token,
      undefined,
      graphVersion,
    );
  }

  let phone = await fetchPhone();
  const platformBefore = String(phone.platform_type ?? "").toUpperCase();
  if (platformBefore !== "CLOUD_API" && phone.is_on_biz_app === true) {
    return reply(
      {
        error:
          "Meta לא מאפשרת רישום Cloud API עם PIN למספר SMB/Coexistence (WhatsApp Business App).",
        code: "smb_coexistence_register_not_available",
        guidance: SMB_COEXISTENCE_REGISTER_GUIDANCE,
        platform_type: platformBefore,
        is_on_biz_app: true,
      },
      400,
    );
  }
  if (platformBefore !== "CLOUD_API") {
    const refusal = await postRegister(reg, graphVersion);
    if (refusal) {
      return refusal;
    }
    phone = await fetchPhone();
  }

  const platformAfter = String(phone.platform_type ?? "").toUpperCase();
  await saveNumberState(call, reg, phone);
  return reply({
    success: true,
    platform_type: platformAfter || phone.platform_type,
    was_on_premise: platformBefore === "ON_PREMISE",
    message:
      platformAfter === "CLOUD_API"
        ? "המספר רשום ל-Cloud API. ניתן ליצור תבניות."
        : "הרישום הושלם, אך Meta עדיין מדווחת סטטוס שונה מ-CLOUD_API. בדקו אימות מספר ב-WhatsApp Manager.",
  });
}

/** POSTs /register; the refusal to send, or null when done or already done. */
async function postRegister(
  reg: Registration,
  graphVersion: string,
): Promise<Response | null> {
  try {
    await graphPost(
      `${reg.phoneNumberId}/register`,
      reg.token,
      { messaging_product: "whatsapp", pin: reg.pin },
      graphVersion,
    );
    return null;
  } catch (error) {
    const message = messageOf(error, "registration failed");
    const metaError = metaErrorOf(error);
    if (/not available for SMB/i.test(message)) {
      return reply(
        {
          error: "Meta לא מאפשרת רישום Cloud API עם PIN למספר SMB/Coexistence.",
          code: "smb_coexistence_register_not_available",
          guidance: SMB_COEXISTENCE_REGISTER_GUIDANCE,
          meta_error: metaError ?? null,
        },
        400,
      );
    }
    if (/already|registered/i.test(message)) {
      return null;
    }
    const pinHint =
      Number(metaError?.error_subcode ?? 0) === 133005
        ? " הקוד לא תואם — בדקו אימות דו-שלבי ב-WhatsApp Business, או הגדירו קוד חדש שם."
        : " ודאו שה-PIN הוא מאימות דו-שלבי של WhatsApp Business (לא Facebook).";
    return reply(
      {
        error: `רישום Cloud API נכשל: ${message}.${pinHint}`,
        code: "cloud_api_registration_failed",
        meta_error: metaError ?? null,
      },
      400,
    );
  }
}

/** Saves the number's platform, name and quality on the line. */
async function saveNumberState(
  call: AuthCall,
  reg: Registration,
  phone: MetaPhone,
) {
  const { settings } = reg;
  const nextSettings = {
    ...settings,
    platform_type: phone.platform_type ?? settings.platform_type ?? null,
    display_phone_number:
      phone.display_phone_number ?? settings.display_phone_number ?? null,
    verified_name: phone.verified_name ?? settings.verified_name ?? null,
    quality_rating: phone.quality_rating ?? settings.quality_rating ?? null,
    cloud_api_registered_at: new Date().toISOString(),
  };
  const { error: updateError } = await call.admin
    .from("tenant_integrations")
    .update({ settings: nextSettings })
    .eq("id", reg.integrationId);
  if (updateError) {
    throw updateError;
  }
}
