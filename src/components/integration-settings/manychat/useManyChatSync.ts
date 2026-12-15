import { useState } from "react";
import { skipToken, useMutation, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { fetchManyChatTags, invokeSyncFunction } from "./manyChatEdge";
import { DEFAULT_TAG_ID, emptyProgress } from "./syncJobTypes";
import { useLeadsToSync } from "./useLeadsToSync";
import { useSyncJob } from "./useSyncJob";

/** Log a failed sync action and show its message. */
function failWith(label: string, fallback: string) {
  return (error: Error) => {
    console.error(label, error);
    toast.error(error.message || fallback);
  };
}

/** Everything the sync tab shows and does: job, counts, tags, start and stop. */
export function useManyChatSync(
  tenantId: string | null | undefined,
  isActive: boolean,
) {
  const [selectedTagId, setSelectedTagId] = useState(DEFAULT_TAG_ID);
  const [resetBeforeSync, setResetBeforeSync] = useState(false);
  const { currentJob, refetchJob } = useSyncJob(tenantId, isActive);
  const { data: leadsToSync, refetch: refetchLeadsCount } = useLeadsToSync(
    tenantId,
    isActive,
  );
  const { data: tags } = useQuery({
    queryKey: ["manychat-tags", tenantId],
    queryFn:
      tenantId && isActive ? () => fetchManyChatTags(tenantId) : skipToken,
  });

  const start = useMutation({
    mutationFn: async () => {
      if (!tenantId) {
        throw new Error("No tenant");
      }
      return invokeSyncFunction("start-sync-job", {
        tenantId,
        tagId: parseInt(selectedTagId),
        resetFirst: resetBeforeSync,
      });
    },
    onSuccess: (data) => {
      if (data.jobId) {
        toast.success("הסנכרון התחיל ברקע - אפשר לסגור את הדפדפן");
        refetchJob();
      } else {
        toast.info(data.message || "אין לידים לסנכרון");
      }
    },
    onError: failWith("Start sync error:", "שגיאה בהתחלת הסנכרון"),
  });

  const stop = useMutation({
    mutationFn: async () => {
      if (!tenantId) {
        throw new Error("No tenant");
      }
      return invokeSyncFunction("stop-sync-job", {
        tenantId,
        jobId: currentJob?.id,
      });
    },
    onSuccess: () => {
      toast.success("הסנכרון נעצר");
      refetchJob();
      refetchLeadsCount();
    },
    onError: failWith("Stop sync error:", "שגיאה בעצירת הסנכרון"),
  });

  return {
    currentJob,
    isJobRunning:
      currentJob?.status === "pending" || currentJob?.status === "running",
    progress: currentJob?.progress || emptyProgress(),
    leadsToSync,
    tags,
    selectedTagId,
    setSelectedTagId,
    resetBeforeSync,
    setResetBeforeSync,
    start,
    stop,
    refresh: () => {
      refetchLeadsCount();
      refetchJob();
    },
  };
}

export type ManyChatSyncState = ReturnType<typeof useManyChatSync>;
