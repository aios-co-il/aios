import type { DbClient } from "../supabase-clients.ts";
import { managerGroupAccessViaAllowedPhones } from "../carmen-group-sender.ts";
import { parsePolicyPhones, policyPhoneList } from "../carmen-access-policy.ts";
import { policyEntriesAreParsed } from "../carmen-config.ts";
import { findCarmenTenantStaffByPhone } from "./tenant-staff.ts";
import type { GroupClients } from "./client-group-audience.ts";
import {
  UNKNOWN_AUTHOR_REPLY,
  type ApprovedIdentity,
  type CarmenIdentityAccess,
  type GroupAuthor,
} from "./group-identity-types.ts";

/** A client contact: only in a group of their own client, when its access row allows contacts. */
export async function clientContactAccess(
  supabase: DbClient,
  input: { phone: string; group: GroupClients; identity: ApprovedIdentity },
): Promise<CarmenIdentityAccess> {
  const { phone, group, identity } = input;
  const client =
    group.status === "clients"
      ? group.clients.find((c) => c.id === identity.client_id)
      : undefined;
  if (!client || group.status !== "clients") {
    return {
      allowed: false,
      reason: "client_contact_wrong_group",
      reply: null,
    };
  }
  // tenant-scope: the tenant's own group row; its access row may sit under a partner tenant (whatsapp_group_client_ids).
  const { data: cga, error } = await supabase
    .from("carmen_client_group_access")
    .select("allow_client_contacts, info_boundary")
    .eq("client_id", client.id)
    .eq("whatsapp_group_id", group.groupId)
    .maybeSingle();
  if (error || (cga && !cga.allow_client_contacts)) {
    if (error) {
      console.error("[carmen] client group access failed", error.message);
    }
    return {
      allowed: false,
      reason: "client_group_access_denied",
      reply: null,
    };
  }
  return {
    allowed: true,
    role: "client_contact",
    phone,
    context: `\n\n[הרשאת זהות מחייבת] הדובר הוא איש קשר של הלקוח ${client.name || client.id} (${client.id}). חברותו בקבוצת הלקוח מאשרת שירות בקבוצה זו. מותר לענות רק במידע חיצוני שאושר ללקוח זה. אסור לחשוף תקשורת פנימית, הערות צוות, מידע כספי פנימי, לקוחות אחרים או דיוני הנהלה.`,
  };
}

/** No identity row: only a tenant manager listed in carmen_allowed_phones. */
export async function allowedPhoneManagerAccess(
  supabase: DbClient,
  author: GroupAuthor,
  phone: string,
): Promise<CarmenIdentityAccess> {
  const staff = await findCarmenTenantStaffByPhone(
    supabase,
    author.tenantId,
    phone,
  );
  const entries = author.policyPhoneEntries ?? [];
  const parsedEntries = policyEntriesAreParsed(entries)
    ? entries
    : parsePolicyPhones(entries);
  const phoneAllowList = policyPhoneList(parsedEntries).length
    ? policyPhoneList(parsedEntries)
    : Array.isArray(author.allowedPhones)
      ? (author.allowedPhones as Array<unknown>)
          .map((p) => String(p).replace(/\D/g, ""))
          .filter(Boolean)
      : [];
  if (
    managerGroupAccessViaAllowedPhones({
      phoneDigits: phone,
      allowedPhones: phoneAllowList,
      isManager: !!staff?.isManager,
    })
  ) {
    return {
      allowed: true,
      role: "staff",
      phone,
      context: `\n\n[הרשאת זהות מחייבת] הדובר הוא ${staff?.displayName || author.senderName || "מנהל"} (${phone}) — מנהל מורשה לפי carmen_allowed_phones. מותר לענות במסגרת הארגון בקבוצה זו בלבד.`,
    };
  }
  return {
    allowed: false,
    reason: "unknown_identity",
    reply: UNKNOWN_AUTHOR_REPLY,
  };
}
