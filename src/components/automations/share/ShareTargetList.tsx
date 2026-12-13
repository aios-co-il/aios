import { Loader2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { ScrollArea } from "@/components/ui/scroll-area";
import type { ShareTenant } from "./shareTargets";

interface ShareTargetListProps {
  loading: boolean;
  tenants: Array<ShareTenant>;
  sharedIds: Set<string>;
  selected: Set<string>;
  onToggle: (id: string) => void;
}

function TenantRow({
  tenant,
  shared,
  checked,
  onToggle,
}: {
  tenant: ShareTenant;
  shared: boolean;
  checked: boolean;
  onToggle: (id: string) => void;
}) {
  return (
    <label className="flex items-center gap-3 p-2 rounded-md hover:bg-muted/50 cursor-pointer">
      <Checkbox checked={checked} onCheckedChange={() => onToggle(tenant.id)} />
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium truncate">{tenant.name}</p>
        {tenant.slug && (
          <p className="text-xs text-muted-foreground truncate">
            {tenant.slug}
          </p>
        )}
      </div>
      {shared && (
        <Badge variant="secondary" className="text-[10px]">
          כבר שותף
        </Badge>
      )}
    </label>
  );
}

/** The tenants to pick from, marking the ones already shared with. */
export function ShareTargetList({
  loading,
  tenants,
  sharedIds,
  selected,
  onToggle,
}: ShareTargetListProps) {
  return (
    <ScrollArea className="h-72 rounded-md border">
      <div className="p-2 space-y-1">
        {loading ? (
          <div className="flex justify-center py-8">
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
          </div>
        ) : tenants.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-8">
            אין ארגונים זמינים לשיתוף
          </p>
        ) : (
          tenants.map((t) => (
            <TenantRow
              key={t.id}
              tenant={t}
              shared={sharedIds.has(t.id)}
              checked={selected.has(t.id)}
              onToggle={onToggle}
            />
          ))
        )}
      </div>
    </ScrollArea>
  );
}
