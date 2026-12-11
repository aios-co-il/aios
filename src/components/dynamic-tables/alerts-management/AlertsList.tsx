import { Bell, Edit2, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";

import {
  COMPARISON_TYPES,
  METRICS,
  OPERATORS,
  type ReportAlert,
  optionLabel,
} from "./alertOptions";

interface AlertsListProps {
  alerts: Array<ReportAlert>;
  isLoading: boolean;
  onToggle: (alert: ReportAlert) => void;
  onEdit: (alert: ReportAlert) => void;
  onDelete: (alert: ReportAlert) => void;
}

/** The table's alerts, each with an on/off switch, edit and delete. */
export function AlertsList({
  alerts,
  isLoading,
  onToggle,
  onEdit,
  onDelete,
}: AlertsListProps) {
  return (
    <div className="space-y-2">
      <h3 className="font-medium text-sm text-muted-foreground">
        התראות מוגדרות ({alerts.length})
      </h3>
      {isLoading ? (
        <div className="text-center py-4 text-muted-foreground">טוען...</div>
      ) : alerts.length === 0 ? (
        <div className="text-center py-8 text-muted-foreground border rounded-lg">
          <Bell className="h-8 w-8 mx-auto mb-2 opacity-50" />
          <p>אין התראות מוגדרות</p>
          <p className="text-sm">
            הוסף התראה כדי לקבל עדכונים על שינויים במדדים
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {alerts.map((alert) => (
            <div
              key={alert.id}
              className={`border rounded-lg p-3 flex items-center justify-between ${
                alert.is_active ? "bg-background" : "bg-muted/50 opacity-60"
              }`}
            >
              <div className="flex-1">
                <div className="font-medium">{alert.name}</div>
                <div className="text-sm text-muted-foreground">
                  {optionLabel(METRICS, alert.metric)} •{" "}
                  {optionLabel(COMPARISON_TYPES, alert.comparison_type)} •{" "}
                  {optionLabel(OPERATORS, alert.operator)} {alert.threshold}
                  {alert.is_percentage ? "%" : ""}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Switch
                  checked={alert.is_active}
                  onCheckedChange={() => onToggle(alert)}
                />
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => onEdit(alert)}
                >
                  <Edit2 className="h-4 w-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => onDelete(alert)}
                >
                  <Trash2 className="h-4 w-4 text-destructive" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
