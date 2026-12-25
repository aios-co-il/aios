import { MessageSquare } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  FLAG_COLORS,
  FLAG_LABELS,
  OVERALL_STATUS_CONFIG,
  type FlagKey,
  type OverallStatus,
} from "@/lib/healthScore";
import type { CrmAlertRow } from "./buildAlertRows";

interface CrmAlertClientRowProps {
  client: CrmAlertRow;
  onOpenComm: (clientId: string, clientName: string) => void;
  onOpenSeo: (clientId: string, clientName: string) => void;
}

export function CrmAlertClientRow({
  client,
  onOpenComm,
  onOpenSeo,
}: CrmAlertClientRowProps) {
  return (
    <div
      className={`flex items-start justify-between gap-2 p-2 rounded-md border text-sm ${
        client.overallStatus === "red"
          ? "bg-surface-status-red border-destructive"
          : "bg-surface-status-yellow border-brand-highlight/60"
      }`}
    >
      <div className="flex items-start gap-2 flex-1 min-w-0">
        <span className="text-base mt-0.5 shrink-0">
          {OVERALL_STATUS_CONFIG[client.overallStatus as OverallStatus]?.dot}
        </span>
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="font-medium truncate">{client.name}</span>
            <Badge
              variant="outline"
              className={`text-xs h-4 px-1 ${
                client.overallStatus === "red"
                  ? "bg-surface-status-red text-destructive border-destructive"
                  : "bg-status-progress-surface text-status-foreground border-brand-highlight/60"
              }`}
            >
              {client.score}
            </Badge>
          </div>
          <div className="flex flex-wrap gap-1 mt-1">
            {(client.flags as Array<FlagKey>).slice(0, 3).map((flag) => (
              <Badge
                key={flag}
                variant="outline"
                className={`text-xs h-4 px-1 ${FLAG_COLORS[flag] || ""}`}
              >
                {FLAG_LABELS[flag]}
              </Badge>
            ))}
            {client.flags.length > 3 && (
              <Badge variant="outline" className="text-xs h-4 px-1">
                +{client.flags.length - 3}
              </Badge>
            )}
          </div>
        </div>
      </div>

      <div className="flex gap-1 shrink-0">
        <Button
          variant="outline"
          size="sm"
          className="h-7 px-2 text-xs"
          onClick={() => onOpenComm(client.id, client.name)}
        >
          <MessageSquare className="h-3 w-3 ml-1" />
          תקשורת
        </Button>
        {(client.services ?? []).includes("seo") && (
          <Button
            variant="outline"
            size="sm"
            className="h-7 px-2 text-xs"
            onClick={() => onOpenSeo(client.id, client.name)}
          >
            🔍 SEO
          </Button>
        )}
      </div>
    </div>
  );
}
