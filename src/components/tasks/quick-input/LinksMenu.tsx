import type { ReactNode } from "react";
import {
  CalendarDays,
  Flag,
  Megaphone,
  Repeat,
  UserPlus,
  Users,
} from "lucide-react";
import { MenuRow } from "./LinksMenuRows";
import type { QuickTaskInputModel } from "./useQuickTaskInput";

interface LinksMenuProps {
  model: QuickTaskInputModel;
  showClient: boolean;
  showCampaigner: boolean;
  reminder: ReactNode;
}

/** The compact menu: one row per link, each opening its panel. */
export function LinksMenu({
  model,
  showClient,
  showCampaigner,
  reminder,
}: LinksMenuProps) {
  const { form } = model;
  const open = form.setLinksPanel;
  const teamCount = form.collaboratorIds.length;
  return (
    <div className="space-y-1">
      {showClient && (
        <MenuRow
          icon={Users}
          label="לקוח"
          value={model.selectedClientName || "לא משויך"}
          onClick={() => open("client")}
        />
      )}
      {showCampaigner && (
        <MenuRow
          icon={Megaphone}
          label="קמפיינר"
          value={model.selectedCampaignerName || "לא משויך"}
          onClick={() => open("campaigner")}
        />
      )}
      <MenuRow
        icon={CalendarDays}
        label="ביצוע"
        value={form.executionDate ? model.executionLabel : "ללא"}
        onClick={() => open("execution")}
      />
      <MenuRow
        icon={Flag}
        label="יעד"
        value={form.targetDate ? model.targetLabel : "ללא"}
        onClick={() => open("target")}
      />
      <MenuRow
        icon={Repeat}
        label="משימה חוזרת"
        value={model.recurrenceLabel || "הגדר תדירות"}
        onClick={() => open("recurrence")}
      />
      {showCampaigner && (
        <MenuRow
          icon={UserPlus}
          label="צוות"
          value={teamCount > 0 ? `${teamCount} אנשים` : "ללא"}
          onClick={() => open("team")}
        />
      )}
      {reminder && <div className="pt-1.5 px-1">{reminder}</div>}
    </div>
  );
}
