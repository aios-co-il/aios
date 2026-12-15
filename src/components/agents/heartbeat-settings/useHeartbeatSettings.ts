import {
  skipToken,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { TablesInsert } from "@/integrations/supabase/types";
import { requireTenantId } from "@/lib/requireTenantId";
import { MANAGER_ROUND_RUN_KIND } from "../../../../supabase/functions/_shared/manager-round/run-kind.ts";
import type {
  HeartbeatSettingsInput,
  HeartbeatSettingsRow,
} from "./heartbeatSettings";

/**
 * The tenant's heartbeat settings, its last 10 heartbeat runs, and the save
 * that upserts the settings row for that tenant.
 */
export function useHeartbeatSettings(tenantId: string | null | undefined) {
  const queryClient = useQueryClient();

  const settingsQuery = useQuery({
    queryKey: ["heartbeat_settings", tenantId],
    queryFn: tenantId ? () => readSettings(tenantId) : skipToken,
  });

  const logsQuery = useQuery({
    queryKey: ["heartbeat_logs", tenantId],
    queryFn: tenantId ? () => readHeartbeatLogs(tenantId) : skipToken,
  });

  const save = useMutation({
    mutationFn: (settings: HeartbeatSettingsInput) =>
      upsertSettings(requireTenantId(tenantId), settings),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["heartbeat_settings", tenantId],
      });
      toast.success("הגדרות Heartbeat נשמרו");
    },
    onError: () => toast.error("שגיאה בשמירת הגדרות"),
  });

  return {
    settings: settingsQuery.data,
    logs: logsQuery.data ?? [],
    save,
  };
}

/** The tenant's settings row, if any. */
async function readSettings(tenantId: string) {
  const { data } = await supabase
    .from("tenant_heartbeat_settings")
    .select("*")
    .eq("tenant_id", tenantId)
    .maybeSingle();
  return data as HeartbeatSettingsRow | null;
}

/** The tenant's last 10 heartbeat runs, newest first. */
async function readHeartbeatLogs(tenantId: string) {
  const { data, error } = await supabase
    .from("heartbeat_logs")
    .select("*")
    .eq("tenant_id", tenantId)
    // Carmen's manager round logs every run; this list is the heartbeat's.
    .neq("run_kind", MANAGER_ROUND_RUN_KIND)
    .order("triggered_at", { ascending: false })
    .limit(10);
  if (error) {
    throw error;
  }
  return data;
}

/** Write the tenant's settings row. */
async function upsertSettings(
  tenantId: string,
  settings: HeartbeatSettingsInput,
) {
  const { error } = await supabase.from("tenant_heartbeat_settings").upsert({
    tenant_id: tenantId,
    ...settings,
    updated_at: new Date().toISOString(),
  } as TablesInsert<"tenant_heartbeat_settings">);
  if (error) {
    throw error;
  }
}
