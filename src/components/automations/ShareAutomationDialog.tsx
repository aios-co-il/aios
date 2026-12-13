import { useMemo, useState } from "react";
import { Loader2, Search } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useCurrentTenant } from "@/hooks/useCurrentTenant";
import { useUserTenants } from "@/hooks/useUserTenants";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { filterShareTargets, useSharedTenantIds } from "./share/shareTargets";
import { ShareTargetList } from "./share/ShareTargetList";
import {
  useCloneAutomation,
  type SharedAutomation,
} from "./share/useCloneAutomation";

interface ShareAutomationDialogProps {
  automation: SharedAutomation | null | undefined;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** Shares an automation read-only with the user's other tenants. */
export function ShareAutomationDialog({
  automation,
  open,
  onOpenChange,
}: ShareAutomationDialogProps) {
  const { userId } = useCurrentUser();
  const { tenantId: sourceTenantId } = useCurrentTenant();
  const { userTenants, isLoading: tenantsLoading } = useUserTenants(userId);
  const [search, setSearch] = useState("");
  const sharedIds = useSharedTenantIds(automation?.id, open);
  const clone = useCloneAutomation(automation, onOpenChange);
  const tenants = useMemo(
    () => filterShareTargets(userTenants, sourceTenantId, search),
    [userTenants, sourceTenantId, search],
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent dir="rtl" className="max-w-lg">
        <DialogHeader>
          <DialogTitle>שתף אוטומציה עם ארגון אחר</DialogTitle>
          <DialogDescription>
            שיתוף "{automation?.name}" כמראה (Mirror) לארגונים נבחרים. האוטומציה
            עצמה תמשיך לרוץ פעם אחת בלבד מהארגון הנוכחי — הארגונים האחרים יראו
            אותה כצפייה בלבד (read-only) ולא יקבלו טריגר נפרד, כך שלא נוצרות
            הפעלות כפולות.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <div className="relative">
            <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="חיפוש ארגון..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pr-9"
            />
          </div>
          <ShareTargetList
            loading={tenantsLoading}
            tenants={tenants}
            sharedIds={sharedIds}
            selected={clone.selected}
            onToggle={clone.toggle}
          />
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={clone.submitting}
          >
            ביטול
          </Button>
          <Button
            onClick={clone.handleClone}
            disabled={clone.selected.size === 0 || clone.submitting}
          >
            {clone.submitting && (
              <Loader2 className="h-4 w-4 ml-2 animate-spin" />
            )}
            שכפל ל-{clone.selected.size} ארגונים
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
