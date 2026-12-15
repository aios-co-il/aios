import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import type { TenantOption } from "./useInviteTenantOptions";

/** Organizations to invite to; the current one is checked by default. */
export function InviteTenantsField({
  options,
  tenantId,
  tenantName,
  value,
  onChange,
}: {
  options: Array<TenantOption>;
  tenantId: string | null | undefined;
  tenantName: string | undefined;
  value: Array<string>;
  onChange: (next: Array<string>) => void;
}) {
  return (
    <div className="md:col-span-2 p-3 border border-amber-500 bg-amber-50 dark:bg-amber-950 rounded-md">
      <Label className="text-amber-900 dark:text-amber-100 font-semibold">
        ארגונים להזמנה
      </Label>
      <p className="text-xs text-amber-700 dark:text-amber-300 mt-1 mb-2">
        הארגון שאתה נמצא בו ({tenantName || "נוכחי"}) מסומן כברירת מחדל. סמן
        ארגונים נוספים להזמנה מרובה.
      </p>
      <div className="border rounded-md p-3 space-y-2 max-h-40 overflow-y-auto bg-background">
        {options.length === 0 ? (
          <p className="text-sm text-muted-foreground">אין ארגונים זמינים</p>
        ) : (
          options.map((org) => (
            <div
              key={org.id}
              className="flex items-center space-x-2 space-x-reverse"
            >
              <input
                type="checkbox"
                id={`invite-tenant-${org.id}`}
                checked={value.includes(org.id)}
                onChange={(e) => {
                  if (e.target.checked) {
                    onChange([...value, org.id]);
                  } else {
                    onChange(value.filter((id) => id !== org.id));
                  }
                }}
                className="rounded border-gray-300 text-primary focus:ring-primary"
              />
              <label
                htmlFor={`invite-tenant-${org.id}`}
                className="text-sm font-medium cursor-pointer flex items-center gap-2"
              >
                {org.name}
                {org.id === tenantId && (
                  <Badge variant="outline" className="text-xs">
                    נוכחי
                  </Badge>
                )}
              </label>
            </div>
          ))
        )}
      </div>
      {value.length > 0 && (
        <p className="text-xs text-amber-700 dark:text-amber-300 mt-1">
          נבחרו {value.length} ארגונים
        </p>
      )}
    </div>
  );
}
