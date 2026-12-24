import { useCurrentTenant } from "@/hooks/useCurrentTenant";
import { OrgClaudeCard } from "./OrgClaudeCard";
import { useMyClaudePhone } from "./useClaudeMembers";

/**
 * Personal area → "ה-Claude שלי בוואטסאפ": a member an org admin allowed (OrgClaudeMembers)
 * connects their own Claude. Hidden from everyone else.
 */
export function MyClaudeCard({
  userId,
}: {
  userId: string | null | undefined;
}) {
  const { tenantId } = useCurrentTenant();
  const { data: phone } = useMyClaudePhone(tenantId, userId);

  if (!tenantId || !phone) {
    return null;
  }
  return (
    <OrgClaudeCard key={tenantId} tenantId={tenantId} memberPhone={phone} />
  );
}
