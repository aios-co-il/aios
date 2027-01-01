import { samePhone } from "../../_shared/carmen/same-phone.ts";
import { findCarmenTenantStaffByPhone } from "../../_shared/carmen/tenant-staff.ts";
import { memberOwnPhone } from "../../_shared/staff-alert/member-phone.ts";
import type { ToolExecutionContext } from "../tool-context.ts";

/**
 * Whose phone rings: the person asking, or null when that isn't certain. A WhatsApp sender whose
 * phone matches no member runs as the line's owner (resolve-run-caller.ts), and would otherwise
 * read and set rings on the owner's phone. So a turn with a sender counts only when the sender's
 * phone is that member's own.
 */
export async function ringUserId({
  supabase,
  tenantId,
  actorUserId,
  callerPhone,
  surface,
}: Pick<
  ToolExecutionContext,
  "supabase" | "tenantId" | "actorUserId" | "callerPhone" | "surface"
>): Promise<string | null> {
  if (!actorUserId || (!callerPhone && surface !== "whatsapp")) {
    return actorUserId;
  }
  if (!callerPhone) {
    return null;
  }
  const staff = await findCarmenTenantStaffByPhone(
    supabase,
    tenantId,
    callerPhone,
  );
  if (staff?.userId === actorUserId) {
    return actorUserId;
  }
  const own = await memberOwnPhone(supabase, tenantId, actorUserId);
  return samePhone(own, callerPhone) ? actorUserId : null;
}
