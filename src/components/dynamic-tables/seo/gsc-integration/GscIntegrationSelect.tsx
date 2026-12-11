import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { ClientIntegration } from "@/lib/tenantIntegrationsClient";

/** Picker of the Google account (own or shared) this report reads. */
export function GscIntegrationSelect({
  integrations,
  value,
  onSelect,
}: {
  integrations: Array<ClientIntegration & { id: string }>;
  value: string;
  onSelect: (integrationId: string) => void;
}) {
  return (
    <Select value={value} onValueChange={onSelect}>
      <SelectTrigger className="h-7 text-xs w-full min-w-0 sm:w-[220px]">
        <SelectValue placeholder="בחר חשבון Google" />
      </SelectTrigger>
      <SelectContent>
        {integrations.map((integration) => {
          const integrationSettings = (integration.settings || {}) as Record<
            string,
            unknown
          >;
          const email = String(
            integrationSettings.google_email || "חשבון Google",
          );
          const owner = integration._isOwn
            ? "שלי"
            : integration._sharedByName || "משותף";
          return (
            <SelectItem
              key={integration.id}
              value={integration.id}
              className="text-xs"
            >
              {email} · {owner}
            </SelectItem>
          );
        })}
      </SelectContent>
    </Select>
  );
}
