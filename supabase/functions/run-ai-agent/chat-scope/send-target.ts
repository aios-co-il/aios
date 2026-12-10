import type { DbClient } from "../../_shared/supabase-clients.ts";
import { asUuidOrNull } from "../../_shared/uuid.ts";

/** Who send_message writes to; phone is null when the contact is not found. */
export interface SendTarget {
  phone: string | null;
  contactName: string | null;
  tenantId: string | null;
}

/**
 * The lead's or client's phone and name for send_message, looked up only
 * inside the caller's tenants. A malformed id finds nothing; a DB error
 * throws.
 */
export async function sendTargetFor(
  supabase: Pick<DbClient, "from">,
  contactType: unknown,
  contactId: unknown,
  tenantIds: Array<string>,
): Promise<SendTarget> {
  const id = asUuidOrNull(contactId);
  if (!id) {
    return { phone: null, contactName: null, tenantId: null };
  }

  return contactType === "lead"
    ? leadTarget(supabase, id, tenantIds)
    : clientTarget(supabase, id, tenantIds);
}

/** The lead's phone and contact or company name. */
async function leadTarget(
  supabase: Pick<DbClient, "from">,
  id: string,
  tenantIds: Array<string>,
): Promise<SendTarget> {
  const { data, error } = await supabase
    .from("leads")
    .select("phone, company_name, contact_name, tenant_id")
    .eq("id", id)
    .in("tenant_id", tenantIds)
    .maybeSingle();
  if (error) {
    throw error;
  }

  return {
    phone: data?.phone ?? null,
    tenantId: data?.tenant_id ?? null,
    contactName: (data?.contact_name || data?.company_name) ?? null,
  };
}

/** The client's phone and contact or client name. */
async function clientTarget(
  supabase: Pick<DbClient, "from">,
  id: string,
  tenantIds: Array<string>,
): Promise<SendTarget> {
  const { data, error } = await supabase
    .from("clients")
    .select("phone, name, contact_name, tenant_id")
    .eq("id", id)
    .in("tenant_id", tenantIds)
    .maybeSingle();
  if (error) {
    throw error;
  }

  return {
    phone: data?.phone ?? null,
    tenantId: data?.tenant_id ?? null,
    contactName: (data?.contact_name || data?.name) ?? null,
  };
}

/** The WhatsApp group send_message writes to. */
export interface GroupTarget {
  groupId: string;
  groupChatId: string;
  groupName: string | null;
  tenantId: string;
}

/**
 * An unblocked WhatsApp group of the caller's own tenant, like list_wa_groups,
 * for send_message with contact_type "group". A malformed id or another
 * tenant's group finds nothing; a DB error throws.
 */
export async function groupTargetFor(
  supabase: Pick<DbClient, "from">,
  groupId: unknown,
  tenantId: string,
): Promise<GroupTarget | null> {
  const id = asUuidOrNull(groupId);
  if (!id) {
    return null;
  }
  const { data, error } = await supabase
    .from("whatsapp_groups")
    .select("id, group_name, group_chat_id, tenant_id")
    .eq("id", id)
    .eq("tenant_id", tenantId)
    .eq("is_blocked", false)
    .maybeSingle();
  if (error) {
    throw error;
  }
  if (!data) {
    return null;
  }

  return {
    groupId: data.id,
    groupChatId: data.group_chat_id,
    groupName: data.group_name ?? null,
    tenantId: data.tenant_id,
  };
}
