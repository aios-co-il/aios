import type { DbClient } from "../supabase-clients.ts";
import { findCarmenTenantStaffByPhone } from "./tenant-staff.ts";
import type { GroupClients } from "./client-group-audience.ts";
import type {
  ApprovedIdentity,
  CarmenIdentityAccess,
  GroupAuthor,
} from "./group-identity-types.ts";

/**
 * A staff identity: a manager answers for the tenant; a campaigner only in a
 * group of a client assigned to them, and a group whose clients could not be
 * read admits nobody but managers.
 */
export async function staffAccess(
  supabase: DbClient,
  input: {
    author: GroupAuthor;
    phone: string;
    group: GroupClients;
    identity: ApprovedIdentity;
  },
): Promise<CarmenIdentityAccess> {
  const { author, phone, group, identity } = input;
  const tenantStaff = await findCarmenTenantStaffByPhone(
    supabase,
    author.tenantId,
    phone,
  );
  const name = identity.display_name || author.senderName;
  if (tenantStaff?.isManager) {
    return {
      allowed: true,
      role: "staff",
      phone,
      context: `\n\n[הרשאת זהות מחייבת] הדובר הוא ${tenantStaff.displayName || name || "מנהל"} בתפקיד ${tenantStaff.role} בארגון הנוכחי. מותר לענות במסגרת הארגון הנוכחי בלבד. אין לחשוף מידע מארגונים אחרים.`,
    };
  }

  const assignments = await readAssignments(supabase, identity.entity_id);
  if (assignments === null || !campaignerMayUseGroup(group, assignments)) {
    return {
      allowed: false,
      reason: "campaigner_not_assigned_to_group_client",
      reply:
        "אני מזהה אותך כאיש צוות, אבל הלקוח של הקבוצה הזו לא משויך אליך ולכן אין לי אפשרות למסור מידע.",
    };
  }
  const clients = assignments
    .filter((a) => a.status === "active" || a.status === "onboarding")
    .map((a) => `${a.name || a.clientId} (${a.clientId})`);
  return {
    allowed: true,
    role: "staff",
    phone,
    context: `\n\n[הרשאת זהות מחייבת] הדובר הוא איש צוות מאומת: ${name || "ללא שם"}. מותר לענות רק לגבי הלקוחות הפעילים המשויכים אליו: ${clients.join(", ") || "אין לקוחות משויכים"}. אין לחשוף מידע על לקוחות אחרים.`,
  };
}

type Assignment = {
  clientId: string;
  name: string | null;
  status: string | null;
};

/** The clients assigned to a campaigner (client_team); null when the read failed. */
async function readAssignments(
  supabase: DbClient,
  campaignerId: string | null,
): Promise<Array<Assignment> | null> {
  if (!campaignerId) {
    return [];
  }
  const { data, error } = await supabase
    .from("client_team")
    .select("client_id, clients(name, status)")
    .eq("campaigner_id", campaignerId);
  if (error) {
    console.error("[carmen] campaigner assignments failed", error.message);
    return null;
  }
  return (data ?? []).map((row) => ({
    clientId: row.client_id,
    name: row.clients?.name ?? null,
    status: row.clients?.status ?? null,
  }));
}

/** A staff group admits any campaigner; a client's group only one assigned to one of its clients. */
export function campaignerMayUseGroup(
  group: GroupClients,
  assignments: Array<{ clientId: string }>,
): boolean {
  if (group.status === "none") {
    return true;
  }
  if (group.status === "failed") {
    return false;
  }
  return group.clients.some((client) =>
    assignments.some((a) => a.clientId === client.id),
  );
}
