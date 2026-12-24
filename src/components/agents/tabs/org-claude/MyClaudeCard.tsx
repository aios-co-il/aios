import { Button } from "@/components/ui/button";
import { useCurrentTenant } from "@/hooks/useCurrentTenant";
import { OrgClaudeCard } from "./OrgClaudeCard";
import { useMyClaudePhone } from "./useClaudeMembers";

/**
 * Personal area → "ה-Claude שלי בוואטסאפ": a member an org admin allowed (OrgClaudeMembers)
 * connects their own Claude. Hidden from everyone else, also while the permission is read, so it
 * does not flash for members who have none.
 */
export function MyClaudeCard({
  userId,
}: {
  userId: string | null | undefined;
}) {
  const { tenantId } = useCurrentTenant();
  const { data: phone, isError, refetch } = useMyClaudePhone(tenantId, userId);

  if (isError && !phone) {
    return (
      <div role="alert" dir="rtl" className="flex items-center gap-2 text-sm">
        <span>לא הצלחנו לבדוק אם אפשר לחבר כאן Claude אישי.</span>
        <Button size="sm" variant="outline" onClick={() => refetch()}>
          ניסיון נוסף
        </Button>
      </div>
    );
  }
  if (!tenantId || !phone) {
    return null;
  }
  return (
    <OrgClaudeCard key={tenantId} tenantId={tenantId} memberPhone={phone} />
  );
}
