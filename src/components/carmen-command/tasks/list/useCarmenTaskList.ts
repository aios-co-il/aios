import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { CarmenTaskRow } from "@/lib/carmenTaskRows";
import { carmenTasksKey } from "../../useCarmenTasks";
import { toggleCarmenTask } from "./toggleCarmenTask";

import { requireTenantId } from "@/lib/requireTenantId";

/** The list's writes: pause/resume a task and the tenant's parallel-task limit. */
export function useCarmenTaskList(tenantId: string | null) {
  const qc = useQueryClient();

  const toggle = useMutation({
    mutationFn: (row: CarmenTaskRow) => toggleCarmenTask(row, tenantId),
    onSuccess: (on) => {
      qc.invalidateQueries({ queryKey: carmenTasksKey(tenantId) });
      qc.invalidateQueries({ queryKey: ["system-cron-jobs"] });
      toast.success(on ? "הופעלה" : "הושהתה");
    },
    onError: (e: Error) => toast.error(e?.message ?? String(e)),
  });

  const { data: maxParallel = 3 } = useQuery({
    queryKey: ["carmen-max-parallel", tenantId],
    enabled: !!tenantId,
    queryFn: () => loadMaxParallel(tenantId),
  });

  const setMaxParallel = useMutation({
    mutationFn: (n: number) => saveMaxParallel(tenantId, n),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["carmen-max-parallel", tenantId] });
      toast.success("עודכן");
    },
    onError: (e: Error) => toast.error(e?.message ?? String(e)),
  });

  return { toggle, maxParallel, setMaxParallel };
}

/** How many tasks may run at once (3 when unset). */
async function loadMaxParallel(tenantId: string | null) {
  const { data } = await supabase
    .from("tenant_heartbeat_settings")
    .select("max_concurrent_tasks")
    .eq("tenant_id", requireTenantId(tenantId))
    .maybeSingle();
  return Number(data?.max_concurrent_tasks) || 3;
}

/** Save the parallel-task limit on the tenant's heartbeat settings. */
async function saveMaxParallel(tenantId: string | null, n: number) {
  const { error } = await supabase
    .from("tenant_heartbeat_settings")
    .upsert(
      { tenant_id: requireTenantId(tenantId), max_concurrent_tasks: n },
      { onConflict: "tenant_id" },
    );
  if (error) {
    throw error;
  }
}
