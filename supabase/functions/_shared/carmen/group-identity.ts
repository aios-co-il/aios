import type { DbClient } from "../supabase-clients.ts";
import {
  SURFACE_GROUP,
  identityAllowsSurface,
} from "../carmen-access-policy.ts";
import { samePhone } from "./same-phone.ts";
import { resolveCarmenIdentityPhone } from "./identity-phone.ts";
import {
  findGroupClients,
  type GroupClients,
} from "./client-group-audience.ts";
import { staffAccess } from "./group-identity-staff.ts";
import {
  allowedPhoneManagerAccess,
  clientContactAccess,
} from "./group-identity-contacts.ts";
import {
  UNKNOWN_AUTHOR_REPLY,
  type ApprovedIdentity,
  type CarmenIdentityAccess,
  type GroupAuthor,
  type IdentityRow,
} from "./group-identity-types.ts";

export type {
  CarmenIdentityAccess,
  GroupAuthor,
} from "./group-identity-types.ts";

const IDENTITY_COLUMNS =
  "id, phone, entity_type, entity_id, client_id, display_name, role_title, status, verified_at, surfaces, scope_mode, allowed_group_ids, dev_escalation_tier";

/**
 * Resolve the current group author. Client-group membership authorizes client
 * contacts for that client only; employees still require explicit approval and
 * phone verification. The group's clients come from `whatsapp_group_client_ids`
 * (AIO-242), so a group linked through `carmen_client_group_access` or a team
 * channel counts as that client's group too.
 */
export async function resolveCarmenGroupIdentity(
  supabase: DbClient,
  author: GroupAuthor,
): Promise<CarmenIdentityAccess> {
  const phone = await resolveCarmenIdentityPhone(
    { from: () => supabase.from("wa_lid_map") },
    author.phoneNumber,
  );
  console.log("[carmen] group identity check", {
    tenantId: author.tenantId,
    chatId: author.chatId,
    phoneNumber: phone || author.phoneNumber,
    senderName: author.senderName,
  });
  if (!phone) {
    return {
      allowed: false,
      reason: "unresolved_group_author",
      reply: UNKNOWN_AUTHOR_REPLY,
    };
  }

  const group = await findGroupClients(supabase, author);
  const identity = await findIdentity(supabase, author.tenantId, phone);
  if (identity?.status === "approved") {
    return await approvedIdentityAccess(supabase, {
      author,
      phone,
      group,
      identity: identity as ApprovedIdentity,
    });
  }
  if (identity) {
    return {
      allowed: false,
      reason: `identity_${identity.status}`,
      reply:
        "אני מזהה את המספר, אבל הוא אינו מורשה כרגע. בקש ממנהל המערכת לאשר אותו בהגדרות קארמן.",
    };
  }
  return await allowedPhoneManagerAccess(supabase, author, phone);
}

/** The tenant's Carmen identity row for this phone (full last nine digits). */
async function findIdentity(
  supabase: DbClient,
  tenantId: string,
  phone: string,
): Promise<IdentityRow | null> {
  const tail = phone.slice(-9);
  const { data, error } = await supabase
    .from("carmen_whatsapp_identities")
    .select(IDENTITY_COLUMNS)
    .eq("tenant_id", tenantId)
    .or(`phone.eq.${phone},phone.ilike.%${tail}`)
    .limit(3);
  if (error) {
    // Never admit on a failed read: the author is answered as unknown.
    console.error("[carmen] identity lookup failed", error.message);
    return null;
  }
  return (data ?? []).find((row) => samePhone(row.phone, phone)) ?? null;
}

/** Access for an approved identity in this group. */
async function approvedIdentityAccess(
  supabase: DbClient,
  input: {
    author: GroupAuthor;
    phone: string;
    group: GroupClients;
    identity: ApprovedIdentity;
  },
): Promise<CarmenIdentityAccess> {
  const { author, phone, group, identity } = input;
  const groupId = group.status === "clients" ? group.groupId : null;
  if (!identityAllowsSurface(identity, SURFACE_GROUP)) {
    return {
      allowed: false,
      reason: "identity_group_surface_denied",
      reply:
        "המספר שלך מורשה לשיחה פרטית, אבל לא בקבוצות WhatsApp. בקש ממנהל המערכת להוסיף הרשאת קבוצה.",
    };
  }
  const listedGroupId = groupId ?? (await groupRowId(supabase, author));
  if (
    Array.isArray(identity.allowed_group_ids) &&
    identity.allowed_group_ids.length > 0 &&
    listedGroupId &&
    !identity.allowed_group_ids.includes(listedGroupId)
  ) {
    return {
      allowed: false,
      reason: "identity_group_not_listed",
      reply: "אני מזהה אותך, אבל הקבוצה הזו לא ברשימת הקבוצות שמורשות לך.",
    };
  }
  if (identity.entity_type === "campaigner") {
    return await staffAccess(supabase, { author, phone, group, identity });
  }
  return await clientContactAccess(supabase, { phone, group, identity });
}

/** The group's row id when it has no clients (a staff group), for allowed_group_ids. */
async function groupRowId(
  supabase: DbClient,
  author: GroupAuthor,
): Promise<string | null> {
  const { data, error } = await supabase
    .from("whatsapp_groups")
    .select("id")
    .eq("tenant_id", author.tenantId)
    .eq("group_chat_id", author.chatId)
    .limit(1)
    .maybeSingle();
  if (error) {
    console.error("[carmen] group row lookup failed", error.message);
  }
  return data?.id ?? null;
}
