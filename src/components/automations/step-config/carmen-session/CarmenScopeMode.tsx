import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import type { CarmenFieldProps } from "./types";

/** Which source the agent answers: everything, groups, phones, the org's leads or private chats. */
export function CarmenScopeModeSelect({
  scopeMode,
  onConfigChange,
}: Pick<CarmenFieldProps, "onConfigChange"> & { scopeMode: string }) {
  return (
    <div className="space-y-2">
      <Label className="text-right block">הגבל למקור</Label>
      <Select
        value={scopeMode}
        onValueChange={(v) => onConfigChange("carmen_scope_mode", v)}
      >
        <SelectTrigger className="text-right">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">כל ההודעות (ללא הגבלה)</SelectItem>
          <SelectItem value="specific_group">קבוצות ספציפיות בלבד</SelectItem>
          <SelectItem value="specific_phone">מספר טלפון ספציפי בלבד</SelectItem>
          <SelectItem value="tenant_leads">רק הלידים של הארגון</SelectItem>
          <SelectItem value="private_only">
            שיחות פרטיות בלבד (לא קבוצות)
          </SelectItem>
        </SelectContent>
      </Select>
    </div>
  );
}

/**
 * Lets the agent answer in every group it is a member of. Without this, any
 * scope other than "specific_group" denies groups entirely.
 */
export function CarmenOpenGroupsToggle({
  configuration,
  onConfigChange,
}: CarmenFieldProps) {
  return (
    <div className="space-y-2 border-t border-red-500/30 pt-3">
      <div className="flex items-start gap-2 justify-end">
        <div className="text-right">
          <Label
            htmlFor="carmen-open-member-groups"
            className="font-semibold cursor-pointer"
          >
            מענה בכל קבוצה שהסוכן חבר בה
          </Label>
          <p className="text-xs text-muted-foreground">
            כשזה כבוי, הסוכן לא יגיב בשום קבוצה אלא אם בחרת "קבוצות ספציפיות
            בלבד" למעלה. כשזה דלוק, הוספת מספר הסוכן לקבוצה היא עצמה האישור,
            והוא יגיב בכל קבוצה שהוא חבר בה. בכל מקרה הסוכן מגיב רק כשפונים אליו
            בשמו במפורש.
          </p>
        </div>
        <Checkbox
          id="carmen-open-member-groups"
          checked={configuration?.carmen_open_member_groups === true}
          onCheckedChange={(checked) =>
            onConfigChange("carmen_open_member_groups", checked === true)
          }
          className="mt-1"
        />
      </div>
    </div>
  );
}
