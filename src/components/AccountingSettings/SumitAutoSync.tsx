import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import type { useSumitIntegration } from "./useSumitIntegration";

/** Auto-sync switch and the last sync time of an active integration. */
export function SumitAutoSync({
  integration,
  saving,
  onToggle,
}: {
  integration: NonNullable<
    ReturnType<typeof useSumitIntegration>["integration"]
  >;
  saving: boolean;
  onToggle: (enabled: boolean) => void;
}) {
  return (
    <div className="pt-6 border-t space-y-4">
      <div className="flex items-center justify-between">
        <div className="space-y-0.5">
          <Label>סנכרון אוטומטי</Label>
          <p className="text-sm text-muted-foreground">
            סנכרן לקוחות וחשבוניות באופן אוטומטי
          </p>
        </div>
        <Switch
          checked={integration.auto_sync_enabled}
          onCheckedChange={onToggle}
          disabled={saving}
        />
      </div>

      {integration.last_sync_at && (
        <p className="text-sm text-muted-foreground">
          סנכרון אחרון:{" "}
          {new Date(integration.last_sync_at).toLocaleString("he-IL")}
        </p>
      )}
    </div>
  );
}
