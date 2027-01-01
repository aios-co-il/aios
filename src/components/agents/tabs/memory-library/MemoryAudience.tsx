import { useState } from "react";
import { Lock, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { MemoryItem } from "@/hooks/useAgentMemory";
import { useShareMemory } from "@/hooks/useAgentMemory/useShareMemory";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { useUserRole } from "@/hooks/useUserRole";

const AUDIENCE_LABELS: Record<string, string> = {
  everyone: "פתוח לכל הארגון",
  client: "למי שיש לו הרשאה ללקוח",
  owner: "פרטי",
  unassigned: "פרטי, בלי שיוך לאדם",
};

/**
 * Who may be told a memory. Its own person (or a super admin) can open it to
 * everyone in the organization and close it again; the database checks that too.
 */
export function MemoryAudience({ item }: { item: MemoryItem }) {
  const { userId } = useCurrentUser();
  const { isSuperAdmin } = useUserRole();
  const share = useShareMemory();
  const [audience, setAudience] = useState(item.audience);
  if (!audience) {
    return null;
  }

  const isOpen = audience === "everyone";
  const isMine = !!userId && item.owner_user_id === userId;
  const canChange = (isMine || isSuperAdmin) && audience !== "client";

  return (
    <div className="flex items-center gap-2 rounded-md border p-2">
      {isOpen ? <Users className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
      <span className="flex-1 text-xs">
        {AUDIENCE_LABELS[audience] ?? audience}
      </span>
      {canChange && (
        <Button
          size="sm"
          variant="outline"
          disabled={share.isPending}
          onClick={() =>
            share.mutate(
              { id: item.id, everyone: !isOpen },
              { onSuccess: setAudience },
            )
          }
        >
          {isOpen ? "סגור לכולם" : "פתח לכולם"}
        </Button>
      )}
    </div>
  );
}
