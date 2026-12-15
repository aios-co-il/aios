// ensure_optin_template: makes sure the WABA has the opt-in template, and
// submits it to Meta for approval when it does not.
import {
  DEFAULT_META_GRAPH_VERSION,
  LEAD_OPTIN_TEMPLATE_NAME,
} from "../../_shared/meta-whatsapp.ts";
import { reply } from "../respond.ts";
import { lineSettings, type WarmCall } from "../request/warm-call.ts";
import { findTemplate, submitTemplate } from "./optin-template-api.ts";

type MetaError = { message?: string; error_user_msg?: string };

/** Reports the template's status, or submits it. */
export async function ensureOptinTemplate(call: WarmCall): Promise<Response> {
  const { admin, body, integrationId } = call;
  const settings = lineSettings(call.integration);
  const wabaId = String(settings.waba_id ?? "");
  const graphVersion = String(
    settings.graph_version ?? DEFAULT_META_GRAPH_VERSION,
  );
  if (!wabaId) {
    return reply({ error: "waba_id_missing" }, 400);
  }

  const { data: tokenRow } = await admin
    .from("meta_whatsapp_tokens")
    .select("access_token")
    .eq("integration_id", integrationId)
    .maybeSingle();
  if (!tokenRow?.access_token) {
    return reply({ error: "meta_whatsapp_token_missing" }, 400);
  }

  const api = { graphVersion, wabaId, accessToken: tokenRow.access_token };
  const templateName = String(body.template_name ?? LEAD_OPTIN_TEMPLATE_NAME);
  const existing = await findTemplate(api, templateName);
  if (existing) {
    return reply({
      success: true,
      created: false,
      template: existing,
      note:
        existing.status === "APPROVED"
          ? "התבנית כבר מאושרת — אפשר לשלוח חימום."
          : `התבנית קיימת בסטטוס ${existing.status}. יש להמתין לאישור Meta.`,
    });
  }

  const created = await submitTemplate(api, templateName);
  if (!created.ok) {
    const metaError = created.json?.error as MetaError | undefined;
    return reply(
      {
        error:
          metaError?.error_user_msg ||
          metaError?.message ||
          "template_create_failed",
        meta_error: metaError,
        hint: "אם Meta דוחה UTILITY — צרו ידנית כ-MARKETING ב-Business Manager עם אותו שם וטקסט.",
      },
      502,
    );
  }
  return reply({
    success: true,
    created: true,
    template: created.json,
    note: "התבנית נשלחה לאישור Meta. שליחת חימום אפשרית רק אחרי סטטוס APPROVED.",
  });
}
