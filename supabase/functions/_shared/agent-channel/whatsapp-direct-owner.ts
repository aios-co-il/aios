import type { DbClient } from "../supabase-clients.ts";
import { isOwnerSender } from "./whatsapp-direct-logic.ts";

/** True when the sender is the connection owner writing from an allowed phone. */
export async function isWhatsAppDirectOwner(
  sb: DbClient,
  args: {
    tenantId: string;
    connectionUserId: string;
    senderPhone: string;
  },
): Promise<boolean> {
  const [{ data: profile }, { data: memberships }] = await Promise.all([
    sb
      .from("profiles")
      .select("phone, campaigner_id")
      .eq("id", args.connectionUserId)
      .maybeSingle(),
    sb
      .from("tenant_users")
      .select("role")
      .eq("tenant_id", args.tenantId)
      .eq("user_id", args.connectionUserId),
  ]);
  const { data: campaigner } = profile?.campaigner_id
    ? await sb
        .from("campaigners")
        .select("phone")
        .eq("tenant_id", args.tenantId)
        .eq("id", profile.campaigner_id)
        .maybeSingle()
    : { data: null };
  const roles = (memberships || []).map((row: { role: string }) =>
    String(row.role),
  );
  const ownerPhones = [profile?.phone, campaigner?.phone];
  return isOwnerSender({
    senderPhone: args.senderPhone,
    ownerPhones,
    roles,
  });
}
