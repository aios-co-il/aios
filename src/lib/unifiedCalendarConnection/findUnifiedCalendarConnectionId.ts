import { supabase } from "@/integrations/supabase/client";
import { normalize } from "./normalize";

export async function findUnifiedCalendarConnectionId(tenantId: string) {
  const { data, error } = await supabase.functions.invoke(
    "unified-connections",
    {
      body: {
        action: "list",
        tenant_id: tenantId,
      },
    },
  );

  if (error) {
    throw error;
  }

  const connections = (data?.connections ?? []) as Array<{
    id: string;
    integration_type?: string;
    settings?: { unified_category?: string | null };
  }>;

  const calendarConnection = connections.find((connection) => {
    if (connection.integration_type === "unified_calendar") {
      return true;
    }
    return normalize(connection.settings?.unified_category).includes(
      "calendar",
    );
  });

  return calendarConnection?.id ?? null;
}
