import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { devTaskAction } from "@/lib/devTasks";
import {
  devTaskKeys,
  errorText,
  sessionToken,
  type DevTaskDetail,
} from "./devTaskApi";

/** Loads one dev task of the tenant and runs its status actions. */
export function useDevTask(tenantId: string | null, devTaskId: string) {
  const qc = useQueryClient();
  const detail = useQuery({
    queryKey: ["carmen-dev-task", devTaskId],
    enabled: !!devTaskId && !!tenantId,
    queryFn: async () =>
      (await devTaskAction(await sessionToken(), {
        action: "get",
        tenant_id: tenantId,
        id: devTaskId,
      })) as DevTaskDetail,
  });

  const act = useMutation({
    mutationFn: async (action: string) =>
      devTaskAction(await sessionToken(), {
        action,
        tenant_id: tenantId,
        id: devTaskId,
      }),
    onSuccess: () => {
      for (const queryKey of devTaskKeys(tenantId, devTaskId)) {
        qc.invalidateQueries({ queryKey });
      }
      toast.success("עודכן");
    },
    onError: (error) => toast.error(errorText(error)),
  });

  return { detail, act };
}
