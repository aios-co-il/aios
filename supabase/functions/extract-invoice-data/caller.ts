import { tenantUserAccess } from "../_shared/auth/tenant-access.ts";
import { type DbClient, userClient } from "../_shared/supabase-clients.ts";

/** The signed-in caller's user id, or null without a valid user token. */
export async function callerUserId(req: Request): Promise<string | null> {
  const authHeader = req.headers.get("Authorization");
  if (!authHeader) {
    return null;
  }
  const {
    data: { user },
    error,
  } = await userClient(authHeader).auth.getUser();
  if (error || !user) {
    console.error(
      "extract-invoice-data: caller not signed in:",
      error?.message,
    );
    return null;
  }
  return user.id;
}

/** Whether the caller belongs to the invoice's tenant or is a super admin. */
export async function callerMayReadInvoice(
  admin: DbClient,
  tenantId: string,
  userId: string,
): Promise<boolean> {
  const access = await tenantUserAccess(admin, tenantId, userId);
  return access.member || access.superAdmin;
}
