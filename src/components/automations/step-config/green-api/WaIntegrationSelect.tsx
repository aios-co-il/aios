import { Loader2 } from "lucide-react";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { WaIntegrationRow, WaProvider } from "./types";

function integrationName(integration: WaIntegrationRow) {
  const settings = integration.settings as Record<string, string> | null;
  const providerLabel =
    integration.integration_type === "manus_wa" ? "Manus WA" : "Green API";
  const name =
    integration.display_name ||
    settings?.instance_name ||
    settings?.connection_name ||
    providerLabel;
  return `${name} · ${providerLabel}`;
}

/** Picks one of the tenant's connections of the chosen provider. */
export function WaIntegrationSelect({
  provider,
  integrations,
  isLoading,
  value,
  onChange,
}: {
  provider: WaProvider;
  integrations: Array<WaIntegrationRow>;
  isLoading: boolean;
  value: string;
  onChange: (value: string) => void;
}) {
  const isManus = provider === "manus_wa";
  return (
    <div className="space-y-2">
      <Label className="text-right block">
        {isManus ? "חיבור Manus" : "חיבור Green API"}
      </Label>
      {isLoading ? (
        <div className="flex items-center justify-center py-2">
          <Loader2 className="h-4 w-4 animate-spin" />
        </div>
      ) : integrations.length > 0 ? (
        <Select value={value} onValueChange={onChange}>
          <SelectTrigger className="text-right">
            <SelectValue placeholder="בחר חיבור..." />
          </SelectTrigger>
          <SelectContent>
            {integrations.map((integration) => (
              <SelectItem key={integration.id} value={integration.id}>
                {integrationName(integration)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      ) : (
        <div className="rounded-lg border border-dashed p-3 text-center">
          <p className="text-sm text-muted-foreground">
            אין חיבור {isManus ? "Manus" : "Green API"} פעיל.
          </p>
          <p className="text-xs text-muted-foreground mt-1">
            הגדר חיבור בעמוד האינטגרציות.
          </p>
        </div>
      )}
    </div>
  );
}
