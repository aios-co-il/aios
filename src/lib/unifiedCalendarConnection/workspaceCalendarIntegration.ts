import { supabase } from "@/integrations/supabase/client";
import {
  calendarCategoryForIntegration,
  pickBestCalendarIntegration,
} from "./calendarIntegrationPick";
import type { WorkspaceIntegration } from "./types";

export async function getWorkspaceCalendarIntegration(tenantId: string) {
  const { data, error } = await supabase.functions.invoke(
    "unified-connections",
    {
      body: {
        action: "list_workspace_integrations",
        tenant_id: tenantId,
      },
    },
  );

  if (error) {
    throw error;
  }

  const integrations = (data?.integrations ??
    []) as Array<WorkspaceIntegration>;
  const best = pickBestCalendarIntegration(integrations);

  if (!best) {
    throw new Error("לא נמצאה אינטגרציית Google Calendar פעילה ב-Unified.");
  }

  return { integration: best, category: calendarCategoryForIntegration(best) };
}
