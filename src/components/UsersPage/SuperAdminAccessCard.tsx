import { Shield } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

/** The owner's switch that lets super admins into the organization or keeps them out. */
export function SuperAdminAccessCard({
  allowAccess,
  onChange,
}: {
  allowAccess: boolean | undefined;
  onChange: (allowAccess: boolean) => void;
}) {
  return (
    <Card className="mt-4 p-4 bg-muted/50">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-2 flex-1">
          <Shield className="h-5 w-5 text-muted-foreground" />
          <div className="flex-1">
            <Label
              htmlFor="super-admin-access"
              className="text-sm font-medium cursor-pointer"
            >
              אפשר גישת Super Admin לארגון
            </Label>
            <p className="text-xs text-muted-foreground mt-0.5">
              קובע אם Super Admin יכול לצפות ולערוך נתונים בארגון שלך
            </p>
          </div>
        </div>
        <Switch
          id="super-admin-access"
          checked={allowAccess ?? true}
          onCheckedChange={(checked) => onChange(!!checked)}
        />
      </div>
    </Card>
  );
}
