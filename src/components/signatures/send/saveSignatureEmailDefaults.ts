import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import type { SignatureEmailColors } from "../../../../supabase/functions/_shared/signature-email-template.ts";
import type { SignatureEmailSettings, TemplateEmails } from "./sendDialogTypes";

interface EmailDefaults {
  tenantId: string;
  emailSettings: SignatureEmailSettings | undefined;
  logoUrl: string | null;
  emailColors: SignatureEmailColors;
}

interface TemplateWording {
  tenantId: string;
  templateEmails: TemplateEmails | undefined;
  templateId: string;
  subject: string;
  body: string;
}

async function upsertTenantSetting(
  tenantId: string,
  settingKey: string,
  settingValue: Json,
) {
  const { error } = await supabase.from("tenant_settings").upsert(
    {
      tenant_id: tenantId,
      setting_key: settingKey,
      setting_value: settingValue,
    },
    { onConflict: "tenant_id,setting_key" },
  );
  if (error) {
    throw error;
  }
}

/** Saves the logo and colors as the tenant's signature email look. */
export function saveSignatureEmailLook({
  tenantId,
  emailSettings,
  logoUrl,
  emailColors,
}: EmailDefaults) {
  return upsertTenantSetting(tenantId, "signature_email", {
    ...(emailSettings ?? {}),
    logoUrl,
    ...emailColors,
  });
}

/** Saves the subject and body as this template's email wording. */
export function saveTemplateEmailWording({
  tenantId,
  templateEmails,
  templateId,
  subject,
  body,
}: TemplateWording) {
  return upsertTenantSetting(tenantId, "signature_template_email", {
    ...(templateEmails ?? {}),
    [templateId]: { subject, body },
  });
}
