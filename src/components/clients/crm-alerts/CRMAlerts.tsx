/**
 * Displays CRM health alerts for active/onboarding clients (yellow/red only).
 */
import { useState } from "react";
import { AlertTriangle, ChevronDown, ChevronUp } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { SeoUpdateModal } from "@/components/clients/SeoUpdateModal";
import { CrmAlertClientRow } from "./CrmAlertClientRow";
import { useCrmAlertsData } from "./useCrmAlertsData";

export function CRMAlerts() {
  const { alertRows } = useCrmAlertsData();
  const [expanded, setExpanded] = useState(true);
  const [, setCommModal] = useState<{
    clientId: string;
    clientName: string;
  } | null>(null);
  const [seoModal, setSeoModal] = useState<{
    clientId: string;
    clientName: string;
  } | null>(null);

  if (alertRows.length === 0) {
    return null;
  }

  const redCount = alertRows.filter((r) => r.overallStatus === "red").length;
  const yellowCount = alertRows.filter(
    (r) => r.overallStatus === "yellow",
  ).length;

  return (
    <Card className="border-brand-highlight/60" dir="rtl">
      <CardHeader className="pb-2 pt-3 px-4">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm font-semibold flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-status-progress" />
            התראות CRM
            <div className="flex gap-1">
              {redCount > 0 && (
                <Badge variant="destructive" className="text-xs h-5 px-1.5">
                  🔴 {redCount}
                </Badge>
              )}
              {yellowCount > 0 && (
                <Badge
                  variant="outline"
                  className="text-xs h-5 px-1.5 bg-status-progress-surface text-status-foreground border-brand-highlight/60"
                >
                  🟡 {yellowCount}
                </Badge>
              )}
            </div>
          </CardTitle>
          <Button
            variant="ghost"
            size="sm"
            className="h-7 w-7 p-0"
            onClick={() => setExpanded(!expanded)}
          >
            {expanded ? (
              <ChevronUp className="h-4 w-4" />
            ) : (
              <ChevronDown className="h-4 w-4" />
            )}
          </Button>
        </div>
      </CardHeader>

      {expanded && (
        <CardContent className="px-4 pb-3 pt-0">
          <div className="space-y-2">
            {alertRows.map((client) => (
              <CrmAlertClientRow
                key={client.id}
                client={client}
                onOpenComm={(clientId, clientName) =>
                  setCommModal({ clientId, clientName })
                }
                onOpenSeo={(clientId, clientName) =>
                  setSeoModal({ clientId, clientName })
                }
              />
            ))}
          </div>
        </CardContent>
      )}

      {seoModal && (
        <SeoUpdateModal
          clientId={seoModal.clientId}
          clientName={seoModal.clientName}
          open={!!seoModal}
          onOpenChange={(open) => !open && setSeoModal(null)}
        />
      )}
    </Card>
  );
}
