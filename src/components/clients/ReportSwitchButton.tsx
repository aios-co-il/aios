import { Power } from "lucide-react";
import { Button } from "@/components/ui/button";
import { canSwitchReportSync, isAdReport } from "@/lib/reportSyncSwitch";

type ReportSwitchTable = {
  integration_type?: string | null;
  campaign_active?: boolean | null;
};

/** The on/off switch of a report: a switched-off report does not sync and Carmen skips it. */
export function ReportSwitchButton({
  table,
  onToggle,
}: {
  table: ReportSwitchTable;
  onToggle: () => void;
}) {
  if (!canSwitchReportSync(table)) {
    return null;
  }
  const on = table.campaign_active ?? true;
  return (
    <Button
      type="button"
      variant={on ? "default" : "outline"}
      size="sm"
      className="h-7 gap-1.5"
      onClick={onToggle}
      title="קובע אם הדוח מסתנכרן ואם כרמן תכלול אותו בעדכונים ובבדיקות התקינות"
    >
      <Power className="h-3.5 w-3.5" />
      {isAdReport(table) ? "קמפיין" : "דוח"}
      {on ? " דלוק" : " כבוי"}
    </Button>
  );
}
