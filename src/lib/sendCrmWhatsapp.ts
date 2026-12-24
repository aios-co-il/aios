import { supabase } from "@/integrations/supabase/client";
import {
  crmWhatsappFunctionName,
  pickCrmWhatsappIntegration,
  type CrmWhatsappIntegration,
} from "@/lib/crmWhatsappRoute";

const WA_TYPES = [
  "manychat",
  "green_api",
  "manus_wa",
  "meta_whatsapp",
] as const;

async function loadTenantWhatsappIntegrations(
  tenantId: string,
  userId: string,
): Promise<Array<CrmWhatsappIntegration>> {
  const { data, error } = await supabase
    .from("tenant_integrations")
    .select("id, integration_type, user_id, connection_visibility")
    .eq("tenant_id", tenantId)
    .eq("is_active", true)
    .in("integration_type", [...WA_TYPES]);
  if (error) {
    throw error;
  }

  const { data: grants } = await supabase
    .from("integration_tenant_access")
    .select("integration_id")
    .eq("accessing_tenant_id", tenantId);
  const grantedIds = (grants || []).map((row) => row.integration_id);
  let granted: Array<CrmWhatsappIntegration> = [];
  if (grantedIds.length > 0) {
    const { data: shared } = await supabase
      .from("tenant_integrations")
      .select("id, integration_type, user_id, connection_visibility")
      .in("id", grantedIds)
      .eq("is_active", true)
      .in("integration_type", [...WA_TYPES]);
    granted = shared || [];
  }

  const { data: permData } = await supabase
    .from("integration_user_permissions")
    .select("integration_id")
    .eq("user_id", userId);
  const permittedIds = new Set(
    (permData || []).map((row) => row.integration_id),
  );
  const grantedIdSet = new Set(grantedIds);

  return [...(data || []), ...granted].filter((row) => {
    if (grantedIdSet.has(row.id)) {
      return true;
    }
    if (row.integration_type === "manychat") {
      return true;
    }
    if (row.user_id === userId) {
      return true;
    }
    if (
      (row as { connection_visibility?: string }).connection_visibility ===
      "org"
    ) {
      return true;
    }
    if (permittedIds.has(row.id)) {
      return true;
    }
    return false;
  });
}

/** A lead's or a client's card, the two contacts the CRM sends WhatsApp to. */
export type CrmContact = { kind: "lead" | "client"; id: string };

/** Sends one WhatsApp message to a lead from the caller's CRM line. */
export function sendCrmWhatsappToLead(input: {
  leadId: string;
  tenantId: string;
  message: string;
}): Promise<{ ok: boolean; skipped?: string; error?: string }> {
  return sendCrmWhatsapp({
    contact: { kind: "lead", id: input.leadId },
    tenantId: input.tenantId,
    message: input.message,
  });
}

/**
 * Sends one WhatsApp message to a lead or a client through the line the contact last used, else
 * the first CRM line the caller may use. Skips without a phone or a line.
 */
export async function sendCrmWhatsapp(input: {
  contact: CrmContact;
  tenantId: string;
  message: string;
}): Promise<{ ok: boolean; skipped?: string; error?: string }> {
  const { data: sessionData } = await supabase.auth.getSession();
  const userId = sessionData?.session?.user?.id;
  if (!userId) {
    return { ok: false, skipped: "no_user" };
  }

  const { data: row, error: rowError } = await supabase
    .from(input.contact.kind === "lead" ? "leads" : "clients")
    .select("id, phone, active_chat_provider")
    .eq("tenant_id", input.tenantId)
    .eq("id", input.contact.id)
    .maybeSingle();
  if (rowError) {
    return { ok: false, error: rowError.message };
  }
  if (!row?.phone) {
    return { ok: false, skipped: "no_phone" };
  }

  const integrations = await loadTenantWhatsappIntegrations(
    input.tenantId,
    userId,
  );
  const picked = pickCrmWhatsappIntegration(
    row.active_chat_provider,
    integrations,
  );
  if (!picked) {
    return { ok: false, skipped: "no_integration" };
  }

  const fn = crmWhatsappFunctionName(picked.type);
  const body: Record<string, unknown> = {
    [input.contact.kind === "lead" ? "leadId" : "clientId"]: row.id,
    message: input.message,
    phoneNumber: row.phone,
    tenantId: input.tenantId,
    integrationId: picked.id,
  };
  if (picked.type === "manychat") {
    body.channel = "whatsapp";
    body.provider = "manychat";
  }

  const { error } = await supabase.functions.invoke(fn, { body });
  if (error) {
    return { ok: false, error: error.message };
  }
  return { ok: true };
}
