import { Settings2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { ClientIntegration } from "@/lib/tenantIntegrationsClient";

/** Props for {@link GscAccountSelect}. */
interface GscAccountSelectProps {
  integrations: Array<ClientIntegration & { id: string }>;
  value: string;
  onChange: (integrationId: string) => void;
}

/** Picks the Google account whose Search Console the report reads. */
export function GscAccountSelect({
  integrations,
  value,
  onChange,
}: GscAccountSelectProps) {
  return (
    <Card className="mb-3 border-primary/20">
      <CardContent className="p-3">
        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Settings2 className="h-4 w-4" />
            <span>חשבון Search Console לדוח:</span>
          </div>
          <Select value={value} onValueChange={onChange}>
            <SelectTrigger className="h-8 w-full max-w-full sm:w-[320px] text-sm">
              <SelectValue placeholder="בחר משתמש Google" />
            </SelectTrigger>
            <SelectContent>
              {integrations.map((integration) => (
                <SelectItem key={integration.id} value={integration.id}>
                  {accountLabel(integration)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </CardContent>
    </Card>
  );
}

/** "email · owner" for one Google connection. */
function accountLabel(integration: ClientIntegration): string {
  const settings = (integration.settings || {}) as Record<string, unknown>;
  const email = String(settings.google_email || "חשבון Google");
  const owner = integration._isOwn
    ? "שלי"
    : integration._sharedByName || "משותף";
  return `${email} · ${owner}`;
}
