// configure_auto_reply: turns the line's thank-you reply to the opt-in button
// on or off, and whether Carmen stays quiet on the lead number.
import {
  DEFAULT_LEAD_THANKS_TEXT,
  LEAD_OPTIN_BUTTON_PAYLOAD,
} from "../../_shared/meta-whatsapp.ts";
import { reply } from "../respond.ts";
import { lineSettings, type WarmCall } from "../request/warm-call.ts";

/** Saves the auto-reply settings on the line. */
export async function configureAutoReply(call: WarmCall): Promise<Response> {
  const { admin, body, integrationId } = call;
  const enabled = body.enabled !== false;
  const thanksText =
    String(body.thanks_text ?? DEFAULT_LEAD_THANKS_TEXT).trim() ||
    DEFAULT_LEAD_THANKS_TEXT;
  const settings = {
    ...lineSettings(call.integration),
    warm_auto_reply_enabled: enabled,
    warm_auto_reply_text: thanksText,
    warm_optin_button_payload: LEAD_OPTIN_BUTTON_PAYLOAD,
    warm_suppress_carmen: body.suppress_carmen !== false,
  };
  const { error } = await admin
    .from("tenant_integrations")
    .update({ settings })
    .eq("id", integrationId);
  if (error) {
    throw error;
  }
  return reply({
    success: true,
    settings: {
      warm_auto_reply_enabled: settings.warm_auto_reply_enabled,
      warm_auto_reply_text: settings.warm_auto_reply_text,
      warm_suppress_carmen: settings.warm_suppress_carmen,
    },
  });
}
