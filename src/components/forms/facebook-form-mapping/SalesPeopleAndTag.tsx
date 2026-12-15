import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { FormMappingSection } from "./useFormMappingSection";

/** The form's default sales people (several) and tag. */
export function SalesPeopleAndTag({ m }: { m: FormMappingSection }) {
  const ids = m.selectedSalesPersonIds;
  return (
    <>
      <div className="space-y-2">
        <Label>אנשי מכירות ברירת מחדל ללידים מטופס זה</Label>
        <div className="border rounded-md p-3 space-y-2 max-h-48 overflow-y-auto">
          {m.salesPeople.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              אין אנשי מכירות זמינים
            </p>
          ) : (
            m.salesPeople.map((sp) => (
              <div key={sp.id} className="flex items-center gap-2">
                <Checkbox
                  id={`sp-${sp.id}`}
                  checked={ids.includes(sp.id)}
                  onCheckedChange={(checked) => {
                    if (checked) {
                      m.setSelectedSalesPersonIds((prev) => [...prev, sp.id]);
                    } else {
                      m.setSelectedSalesPersonIds((prev) =>
                        prev.filter((id) => id !== sp.id),
                      );
                    }
                  }}
                />
                <label
                  htmlFor={`sp-${sp.id}`}
                  className="text-sm cursor-pointer flex-1"
                >
                  {sp.full_name}
                </label>
              </div>
            ))
          )}
        </div>
        {ids.length > 0 && (
          <div className="flex items-center gap-2">
            <Badge variant="secondary">{ids.length} נבחרו</Badge>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => m.setSelectedSalesPersonIds([])}
              className="h-6 text-xs"
            >
              נקה בחירה
            </Button>
          </div>
        )}
        <p className="text-xs text-muted-foreground">
          לידים מטופס זה ישויכו אוטומטית לכל אנשי המכירות שנבחרו
        </p>
      </div>

      <div className="space-y-2">
        <Label>תווית ברירת מחדל ללידים מטופס זה</Label>
        <Select value={m.selectedTag} onValueChange={m.setSelectedTag}>
          <SelectTrigger>
            <SelectValue placeholder="בחר תווית (אופציונלי)" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="none">ללא תווית</SelectItem>
            {m.tags.map((tag) => (
              <SelectItem key={tag.id} value={tag.id}>
                <div className="flex items-center gap-2">
                  <div
                    className="w-3 h-3 rounded-full"
                    style={{ backgroundColor: tag.color }}
                  />
                  {tag.name}
                </div>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <p className="text-xs text-muted-foreground">
          לידים מטופס זה יקבלו אוטומטית את התווית שנבחרה
        </p>
      </div>
    </>
  );
}
