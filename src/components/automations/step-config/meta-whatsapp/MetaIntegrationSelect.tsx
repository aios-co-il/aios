import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { MetaConfigChange, MetaIntegrationRow } from "./types";

function integrationLabel(row: MetaIntegrationRow) {
  const settings = row.settings as { display_phone_number?: string } | null;
  return settings?.display_phone_number || row.display_name || row.id;
}

export function MetaIntegrationSelect({
  integrations,
  isLoading,
  selectedIntegrationId,
  onConfigChange,
}: {
  integrations: Array<MetaIntegrationRow>;
  isLoading: boolean;
  selectedIntegrationId: string;
  onConfigChange: MetaConfigChange;
}) {
  return (
    <div className="space-y-2">
      <Label className="block text-right">חיבור Meta WhatsApp</Label>
      {isLoading ? (
        <p className="text-xs text-muted-foreground">טוען חיבורים...</p>
      ) : integrations.length === 0 ? (
        <p className="text-xs text-destructive">
          אין חיבור Meta WhatsApp פעיל בארגון
        </p>
      ) : (
        <Select
          value={selectedIntegrationId}
          onValueChange={(value) =>
            onConfigChange("meta_whatsapp_integration_id", value)
          }
        >
          <SelectTrigger dir="rtl">
            <SelectValue placeholder="בחרו מספר" />
          </SelectTrigger>
          <SelectContent>
            {integrations.map((row) => (
              <SelectItem key={row.id} value={row.id}>
                {integrationLabel(row)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
    </div>
  );
}
