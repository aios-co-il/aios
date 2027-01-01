import { z } from "zod";
import type { ClientIntegration } from "@/lib/tenantIntegrationsClient";
import { Globe, Lock, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

/** The icon of a connection's visibility. */
function visibilityIcon(value: string | null) {
  if (value === "org") {
    return <Globe className="h-3 w-3 text-blue-500" />;
  }
  if (value === "shared") {
    return <Users className="h-3 w-3 text-violet-500" />;
  }
  return <Lock className="h-3 w-3 text-muted-foreground" />;
}

interface Props {
  integrations: Array<ClientIntegration>;
  value: string;
  onChange: (id: string) => void;
}

/** Picks which Facebook connection the table uses. */
export function ConnectionSelect({ integrations, value, onChange }: Props) {
  return (
    <div className="space-y-2">
      <Label>חיבור Facebook לשימוש</Label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger>
          <SelectValue placeholder="בחר חיבור" />
        </SelectTrigger>
        <SelectContent>
          {integrations.map((integration) => {
            const { data: settings } = pageSettings.safeParse(
              integration.settings,
            );
            const visibility =
              integration.connection_visibility ||
              (integration._isOwn ? "private" : null);
            return (
              <SelectItem key={integration.id} value={integration.id}>
                <div className="flex items-center gap-2">
                  {visibilityIcon(visibility)}
                  <span>{settings?.page_name || "Facebook"}</span>
                  {integration._isOwn && (
                    <Badge variant="secondary" className="py-0 text-xs">
                      שלי
                    </Badge>
                  )}
                </div>
              </SelectItem>
            );
          })}
        </SelectContent>
      </Select>
    </div>
  );
}

const pageSettings = z.object({ page_name: z.string().nullish() });
