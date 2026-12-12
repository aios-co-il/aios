import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { FbStepLabel, FbStepLoading } from "./FbStepLabel";

/** Step 1: the tenant's Facebook Lead Ads connection. */
export function FbIntegrationStep({
  integrations,
  isLoading,
  value,
  onChange,
}: {
  integrations: Array<{ id: string; settings: unknown }> | undefined;
  isLoading: boolean;
  value: string;
  onChange: (integrationId: string) => void;
}) {
  return (
    <div className="space-y-2">
      <FbStepLabel step={1} text="חיבור Facebook" />
      {isLoading ? (
        <FbStepLoading />
      ) : integrations && integrations.length > 0 ? (
        <Select value={value} onValueChange={onChange}>
          <SelectTrigger className="text-right">
            <SelectValue placeholder="בחר חיבור..." />
          </SelectTrigger>
          <SelectContent>
            {integrations.map((integration) => (
              <SelectItem key={integration.id} value={integration.id}>
                {(integration.settings as { connection_name?: string } | null)
                  ?.connection_name || "Facebook Lead Ads"}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      ) : (
        <div className="rounded-lg border border-dashed p-3 text-center">
          <p className="text-sm text-muted-foreground">
            אין חיבור Facebook פעיל.
          </p>
          <p className="text-xs text-muted-foreground mt-1">
            הגדר אינטגרציית Facebook Lead Ads בעמוד האינטגרציות.
          </p>
        </div>
      )}
    </div>
  );
}
