import type { Tables } from "@/integrations/supabase/types";

type WaConnectionRow = Pick<
  Tables<"tenant_integrations">,
  "id" | "integration_type" | "display_name" | "is_active" | "settings"
>;

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import {
  resolveCarmenConnectionRole,
  type CarmenConnectionRole,
} from "../../../../supabase/functions/_shared/carmen-connection-role.ts";

/**
 * Sets a WhatsApp connection's Carmen role; refuses a second primary while
 * another active connection already is one.
 */
export function useConnectionRole(
  tenantId: string | null,
  rows: Array<WaConnectionRow>,
) {
  const qc = useQueryClient();
  const tenantHasActiveManus = rows.some(
    (r) => r.integration_type === "manus_wa" && r.is_active,
  );
  const setRole = useMutation({
    mutationFn: async ({
      row,
      role,
    }: {
      row: WaConnectionRow;
      role: CarmenConnectionRole;
    }) => {
      if (
        role === "primary" &&
        rows.some(
          (r) =>
            r.id !== row.id &&
            r.is_active &&
            resolveCarmenConnectionRole(r, { tenantHasActiveManus }) ===
              "primary",
        )
      ) {
        throw new Error(
          "כבר יש חיבור ראשי. העבירו אותו קודם למשני — לכרמן יש טלפון ראשי אחד.",
        );
      }
      const settings =
        row.settings &&
        typeof row.settings === "object" &&
        !Array.isArray(row.settings)
          ? row.settings
          : {};
      const { error } = await supabase
        .from("tenant_integrations")
        .update({ settings: { ...settings, carmen_role: role } })
        .eq("id", row.id);
      if (error) {
        throw error;
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["carmen-wa-connections", tenantId] });
      toast.success("התפקיד עודכן");
    },
    onError: (e) => toast.error(e?.message ?? String(e)),
  });

  return { setRole, tenantHasActiveManus };
}
