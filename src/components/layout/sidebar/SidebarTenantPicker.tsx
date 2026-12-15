import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useTenant } from "@/contexts/TenantContext";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { switchSidebarTenant } from "./switchSidebarTenant";
import type { SidebarTenant } from "./useSidebarTenants";

/** The organization name, or a picker when the user belongs to several. */
export function SidebarTenantPicker({
  userTenants,
}: {
  userTenants: Array<SidebarTenant> | undefined;
}) {
  const { userId } = useCurrentUser();
  const { currentTenantId } = useTenant();

  if (userTenants?.length === 1) {
    return (
      <span className="truncate text-right text-sm font-semibold text-sidebar-foreground">
        {userTenants[0].name}
      </span>
    );
  }
  if (!userTenants || userTenants.length < 2) {
    return null;
  }
  return (
    <Select
      value={currentTenantId || undefined}
      onValueChange={(tenantId) => {
        if (userId) {
          void switchSidebarTenant(userId, tenantId);
        }
      }}
    >
      <SelectTrigger className="h-8 w-full border-0 shadow-none focus:ring-0 bg-sidebar-accent/50 text-xs font-semibold text-sidebar-foreground">
        <SelectValue placeholder="בחר ארגון" />
      </SelectTrigger>
      <SelectContent
        className="bg-popover border border-border shadow-lg z-[9999]"
        position="popper"
        sideOffset={4}
        align="start"
        side="bottom"
      >
        {userTenants
          .filter((t) => t.id)
          .map((t) => (
            <SelectItem key={t.id} value={t.id}>
              {t.name}
            </SelectItem>
          ))}
      </SelectContent>
    </Select>
  );
}
