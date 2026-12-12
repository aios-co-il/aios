import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ReportSenderDefaultCard } from "@/components/report-sender/ReportSenderDefaultCard";
import {
  resolveCarmenConnectionRole,
  type CarmenConnectionRole,
} from "../../../../supabase/functions/_shared/carmen-connection-role.ts";
import { SecondaryConnectionAutomationForm } from "../SecondaryConnectionAutomationForm";
import { ConnectionRoleSelect } from "./ConnectionRoleSelect";
import { useConnectionRole } from "./useConnectionRole";

const ROLE_HINTS: Record<CarmenConnectionRole, string> = {
  primary: "הטלפון של כרמן",
  secondary: "רק עם מילת טריגר",
  none: "כרמן לא עונה כאן",
};

const WA_TYPES: Record<string, { label: string }> = {
  manus_wa: { label: "Manus WA" },
  green_api: { label: "Green API" },
  meta_whatsapp: { label: "Meta WhatsApp" },
};

/** Carmen's WhatsApp connections: each one's role, settings and secondary-line automations. */
export function WhatsAppConnections({
  tenantId,
  onNavigate,
}: {
  tenantId: string | null;
  onNavigate: (path: string) => void;
}) {
  const { data: rows = [], isLoading } = useQuery({
    queryKey: ["carmen-wa-connections", tenantId],
    enabled: !!tenantId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("tenant_integrations")
        .select("id, integration_type, display_name, is_active, settings")
        .eq("tenant_id", tenantId!)
        .in("integration_type", Object.keys(WA_TYPES));
      if (error) {
        throw error;
      }
      return data ?? [];
    },
  });
  const [creatingFor, setCreatingFor] = useState<string | null>(null);
  const { setRole, tenantHasActiveManus } = useConnectionRole(tenantId, rows);

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">
        החיבור הראשי הוא הטלפון של כרמן: ממנו יוצאות ההתראות, הדוחות והשיחות.
        בחיבור משני, למשל הטלפון שלך, כרמן עונה רק כשכותבים את מילת הטריגר, רק
        דרך אוטומציה שמוצמדת לחיבור הזה (עם הנחיות משלה), ולעולם לא שולחת ממנו
        התראות מערכת.
      </p>
      {isLoading && <p className="text-sm text-muted-foreground">טוען…</p>}
      {!isLoading && rows.length === 0 && (
        <p className="text-sm text-muted-foreground">
          אין עדיין חיבורי ווטסאפ.
        </p>
      )}
      {rows.map((row: any) => {
        const meta = WA_TYPES[row.integration_type];
        const role = resolveCarmenConnectionRole(row, {
          tenantHasActiveManus,
        });
        return (
          <div
            key={row.id}
            className="flex w-full flex-wrap items-center justify-between gap-2 rounded-lg border p-3"
          >
            <button
              type="button"
              onClick={() =>
                onNavigate(`settings/whatsapp/${row.integration_type}`)
              }
              className="min-w-0 flex-1 text-right hover:underline"
            >
              <span className="block truncate font-medium">
                {row.display_name || meta?.label}
              </span>
              <span className="block text-xs text-muted-foreground">
                {meta?.label} · {ROLE_HINTS[role]}
              </span>
            </button>
            <span className="flex items-center gap-2">
              {!row.is_active && <Badge variant="secondary">כבוי</Badge>}
              {role === "secondary" && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    setCreatingFor(creatingFor === row.id ? null : row.id)
                  }
                >
                  + אוטומציה
                </Button>
              )}
              <ConnectionRoleSelect
                role={role}
                disabled={setRole.isPending}
                onChange={(next) => setRole.mutate({ row, role: next })}
              />
            </span>
            {creatingFor === row.id && (
              <div className="w-full">
                <SecondaryConnectionAutomationForm
                  tenantId={tenantId}
                  integration={row}
                  onDone={() => setCreatingFor(null)}
                />
              </div>
            )}
          </div>
        );
      })}
      <div className="flex flex-wrap gap-2 pt-1">
        {Object.entries(WA_TYPES).map(([type, meta]) => (
          <Button
            key={type}
            variant="outline"
            size="sm"
            onClick={() => onNavigate(`settings/whatsapp/${type}`)}
          >
            הגדרות {meta.label}
          </Button>
        ))}
        <Button
          variant="outline"
          size="sm"
          onClick={() => onNavigate("settings/automations")}
        >
          אוטומציות ומילות טריגר
        </Button>
      </div>
      {tenantId && <ReportSenderDefaultCard tenantId={tenantId} />}
    </div>
  );
}
