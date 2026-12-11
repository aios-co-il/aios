import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { GreenApiActionSettings, GreenApiConfigChange } from "./types";

/** Instance id and token of a Green API connection from outside the tenant. */
export function WaExternalConnectionFields({
  configuration,
  onConfigChange,
}: {
  configuration: GreenApiActionSettings;
  onConfigChange: GreenApiConfigChange;
}) {
  return (
    <div className="space-y-3 rounded-lg border bg-muted/30 p-3">
      <p className="text-xs text-muted-foreground text-right">
        הזן פרטי חיבור Green API חיצוני:
      </p>
      <div className="space-y-2">
        <Label className="text-right block text-xs">Instance ID</Label>
        <Input
          value={configuration?.external_instance_id || ""}
          onChange={(e) =>
            onConfigChange("external_instance_id", e.target.value)
          }
          placeholder="למשל: 7103..."
          dir="ltr"
          className="text-right"
        />
      </div>
      <div className="space-y-2">
        <Label className="text-right block text-xs">API Token</Label>
        <Input
          value={configuration?.external_api_token || ""}
          onChange={(e) => onConfigChange("external_api_token", e.target.value)}
          placeholder="למשל: abc123..."
          dir="ltr"
          className="text-right"
          type="password"
        />
      </div>
    </div>
  );
}
