import {
  dropUnresolvedTemplateLines,
  sanitizeTemplateParameter,
} from "../../_shared/meta-whatsapp.ts";
import { findMetaStepClientRecipient } from "../client-recipient.ts";
import { replaceTemplateVariables } from "../template-variables.ts";
import { resolveMetaDestinationPhone } from "./meta-destination.ts";

/** The step's destination phone, refused when it is not 10 to 15 digits. */
export function checkedMetaDestination(
  config: any,
  data: any,
  tenantId: string,
): string {
  const phoneNumber = resolveMetaDestinationPhone(config, data);
  if (phoneNumber.length < 10 || phoneNumber.length > 15) {
    throw new Error(
      `מספר הטלפון של הנמען אינו תקין (${phoneNumber}). בדקו את client_phone ב-Make/Webhook.`,
    );
  }
  const clientName = String(data?.client_name ?? "").trim();
  if (clientName === "שם הלקוח" || clientName.toLowerCase() === "test") {
    console.warn(
      "[meta-whatsapp] placeholder client_name in lead alert payload",
      {
        tenantId,
        clientName,
        phoneNumber,
      },
    );
  }
  return phoneNumber;
}

/**
 * The send-meta-whatsapp-message body without its message: who sends, to
 * which phone, and the lead or client the chat row is attached to.
 */
export async function metaSendPayload(
  supabase: any,
  config: any,
  data: any,
  sender: {
    tenantId: string;
    integrationId: string;
    senderUserId: string;
    phoneNumber: string;
  },
): Promise<Record<string, unknown>> {
  const { tenantId, phoneNumber } = sender;
  // Prefer attaching the outbound chat row to the client when this is a
  // lead→client alert (phone_field=client_phone). Keep lead_id for context
  // when present — send-meta allows both once phoneNumber is set.
  const phoneField = String(config.phone_field || "phone");
  const sendingToClient =
    phoneField === "client_phone" || phoneField === "recipient_phone";
  const leadId = sendingToClient
    ? data?.lead_id || null
    : data?.lead_id || data?.id || null;
  const clientRecipientId = await findMetaStepClientRecipient(supabase, {
    tenantId,
    phoneNumber,
    data,
    leadId,
  });
  return {
    tenantId,
    integrationId: sender.integrationId,
    senderUserId: sender.senderUserId,
    phoneNumber,
    clientId: clientRecipientId || data?.client_id || null,
    leadId,
    ...(clientRecipientId ? { sendKind: "automation" } : {}),
  };
}

/** Adds the approved template with its resolved variables, or the text message. */
export function addMetaMessage(
  payload: Record<string, unknown>,
  config: any,
  data: any,
  sendMode: "template" | "text",
  tenantSlug: string | undefined,
): void {
  if (sendMode === "template") {
    const templateName = String(config.template_name || "").trim();
    if (!templateName) {
      throw new Error("יש לבחור תבנית WhatsApp מאושרת");
    }
    const language = String(config.template_language || "he").trim() || "he";
    const variables = Array.isArray(config.template_variables)
      ? config.template_variables
      : [];
    const resolved = variables.map((value: unknown) =>
      sanitizeTemplateParameter(
        resolveLine(
          dropUnresolvedTemplateLines(String(value ?? ""), resolveLine),
        ),
      ),
    );
    payload.template = {
      name: templateName,
      language,
      ...(resolved.length
        ? {
            components: [
              {
                type: "body",
                parameters: resolved.map((text: string) => ({
                  type: "text",
                  text,
                })),
              },
            ],
          }
        : {}),
    };
  } else {
    if (!config.message_template) {
      throw new Error("תבנית הודעה לא הוגדרה");
    }
    payload.message = replaceTemplateVariables(
      config.message_template,
      { ...data },
      tenantSlug,
    );
  }

  /** One template line with the run's variables filled in. */
  function resolveLine(line: string) {
    return replaceTemplateVariables(line, { ...data }, tenantSlug);
  }
}
