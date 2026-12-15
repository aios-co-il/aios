import { useEffect, useRef } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { syncCarmenManusGroups } from "@/lib/carmenManusGroups";
import type { ConversationAccessQueries } from "./useConversationAccessQueries";

/**
 * Pulls the tenant's Manus groups, once, when they were never synced or the
 * stored list is shorter than the last sync reported.
 */
export function useManusGroupSync(
  tenantId: string | null | undefined,
  data: ConversationAccessQueries,
) {
  const qc = useQueryClient();
  const autoManusSyncRef = useRef(false);
  const { manusSyncInfo, manusGroups, groupsLoading } = data;

  const syncManusGroups = useMutation({
    mutationFn: async () => {
      if (!tenantId) {
        throw new Error("חסר tenant");
      }
      return syncCarmenManusGroups(tenantId);
    },
    onSuccess: (result) => {
      qc.invalidateQueries({ queryKey: ["carmen-manus-groups", tenantId] });
      qc.invalidateQueries({ queryKey: ["carmen-manus-sync-info", tenantId] });
      if (result.warning) {
        toast.warning(
          `${result.syncedCount ?? 0} קבוצות נטענו: ${result.warning}`,
        );
      } else {
        toast.success(`סונכרנו ${result.syncedCount ?? 0} קבוצות מ-Manus`);
      }
    },
    onError: (e: Error) => toast.error(e.message || "סנכרון קבוצות נכשל"),
  });

  const groupsCountMismatch =
    !!manusSyncInfo?.hasSync &&
    (manusSyncInfo.count || 0) > (manusGroups?.length || 0);

  useEffect(() => {
    if (autoManusSyncRef.current || !tenantId || groupsLoading) {
      return;
    }
    if (syncManusGroups.isPending) {
      return;
    }
    const needsSync =
      !manusSyncInfo?.hasSync ||
      groupsCountMismatch ||
      (manusGroups?.length || 0) === 0;
    if (!needsSync) {
      return;
    }
    autoManusSyncRef.current = true;
    syncManusGroups.mutate();
  }, [
    tenantId,
    groupsLoading,
    manusSyncInfo?.hasSync,
    manusSyncInfo?.count,
    manusGroups?.length,
    groupsCountMismatch,
    syncManusGroups.isPending,
  ]);

  return { syncManusGroups, groupsCountMismatch };
}
