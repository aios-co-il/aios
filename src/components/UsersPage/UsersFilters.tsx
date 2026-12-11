import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { UserFilterValues } from "./filterUsers";

/** Agency filter, search box and the count of members shown. */
export function UsersFilters({
  values,
  onChange,
  agencies,
  shownCount,
  tenantName,
}: {
  values: UserFilterValues;
  onChange: (next: UserFilterValues) => void;
  agencies: Array<{ id: string; name: string }>;
  shownCount: number;
  tenantName: string | undefined;
}) {
  return (
    <div className="mb-4 flex flex-col sm:flex-row flex-wrap gap-3 items-start sm:items-center">
      <div className="flex flex-col sm:flex-row gap-2 sm:items-center w-full sm:w-auto">
        <Label className="text-sm font-medium shrink-0">סנן לפי סוכנות:</Label>
        <Select
          value={values.agencyFilter}
          onValueChange={(agencyFilter) =>
            onChange({ ...values, agencyFilter })
          }
        >
          <SelectTrigger className="w-full sm:w-[220px]">
            <SelectValue placeholder="כל הסוכנויות" />
          </SelectTrigger>
          <SelectContent align="end">
            <SelectItem value="all">כל הסוכנויות</SelectItem>
            {agencies.map((agency) => (
              <SelectItem key={agency.id} value={agency.id}>
                {agency.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="flex flex-col sm:flex-row gap-2 sm:items-center w-full sm:flex-1 sm:max-w-xs">
        <Label className="text-sm font-medium shrink-0">חיפוש:</Label>
        <Input
          value={values.searchTerm}
          onChange={(e) => onChange({ ...values, searchTerm: e.target.value })}
          placeholder="שם או אימייל..."
          className="w-full"
        />
      </div>
      <p className="text-xs text-muted-foreground">
        {shownCount} משתמשים ב{tenantName || "ארגון"}
      </p>
    </div>
  );
}
