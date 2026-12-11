import { cloneSignatureFromTemplate } from "../../_shared/signature/clone-template.ts";
import { resolveTenantOwnerId } from "../../_shared/signature/email-settings.ts";
import { sendSignatureDocumentEmails } from "../../_shared/signature/send-signing-emails.ts";
import { replaceTemplateVariables } from "../template-variables.ts";

export async function executeSendSignature(
  supabase: any,
  config: any,
  data: any,
  tenantId: string,
) {
  const templateDocumentId = config?.template_document_id;
  if (!templateDocumentId) {
    throw new Error("חסרה תבנית חתימה בהגדרות האוטומציה");
  }

  const { data: tenant } = await supabase
    .from("tenants")
    .select("slug")
    .eq("id", tenantId)
    .single();
  const tenantSlug = tenant?.slug || "";

  const recipientNameField = config?.recipient_name_field || "contact_name";
  const recipientEmailField = config?.recipient_email_field || "email";
  const recipientName =
    replaceTemplateVariables(
      `{{${recipientNameField}}}`,
      data,
      tenantSlug,
    ).trim() ||
    data.contact_name ||
    data.name ||
    "לקוח";
  const recipientEmail =
    replaceTemplateVariables(
      `{{${recipientEmailField}}}`,
      data,
      tenantSlug,
    ).trim() || data.email;

  if (!recipientEmail) {
    throw new Error("לא נמצאה כתובת אימייל לשליחת חתימה");
  }

  const documentTitle = config?.document_title_template
    ? replaceTemplateVariables(
        config.document_title_template,
        data,
        tenantSlug,
      ).trim()
    : undefined;

  const createdBy = await resolveTenantOwnerId(supabase, tenantId);
  const documentId = await cloneSignatureFromTemplate(supabase, {
    templateDocumentId,
    tenantId,
    createdBy,
    recipientName,
    recipientEmail,
    documentTitle,
  });

  const baseUrl =
    config?.base_url || Deno.env.get("APP_BASE_URL") || "https://aios.co.il";
  const sendResult = await sendSignatureDocumentEmails(supabase, {
    documentId,
    tenantId,
    baseUrl,
    senderName: config?.sender_name || undefined,
  });

  return {
    success: true,
    document_id: documentId,
    recipient_email: recipientEmail,
    emails_sent: sendResult.sent,
  };
}
