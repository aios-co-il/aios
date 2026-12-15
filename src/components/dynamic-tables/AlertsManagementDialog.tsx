import { useState } from "react";
import { Bell, Plus } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import { AlertFormPanel } from "./alerts-management/AlertFormPanel";
import { AlertsList } from "./alerts-management/AlertsList";
import {
  type AlertFormData,
  EMPTY_ALERT_FORM,
  type ReportAlert,
  alertFormData,
} from "./alerts-management/alertOptions";
import { useReportAlerts } from "./alerts-management/useReportAlerts";

interface AlertsManagementDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tableId: string;
}

/** Lists a table's report alerts and adds, edits, toggles and deletes them. */
export function AlertsManagementDialog({
  open,
  onOpenChange,
  tableId,
}: AlertsManagementDialogProps) {
  const [isAddingNew, setIsAddingNew] = useState(false);
  const [editingAlert, setEditingAlert] = useState<ReportAlert | null>(null);
  const [formData, setFormData] = useState<AlertFormData>(EMPTY_ALERT_FORM);
  const { alertsQuery, createMutation, updateMutation, deleteMutation } =
    useReportAlerts(tableId, open, resetForm);
  const alerts = alertsQuery.data ?? [];

  /** Closes the form and clears it. */
  function resetForm() {
    setFormData(EMPTY_ALERT_FORM);
    setIsAddingNew(false);
    setEditingAlert(null);
  }

  /** Saves the form as a new alert, or over the one being edited. */
  function handleSubmit() {
    if (!formData.name.trim()) {
      toast.error("נא להזין שם להתראה");
      return;
    }
    if (editingAlert) {
      updateMutation.mutate({ id: editingAlert.id, data: formData });
    } else {
      createMutation.mutate(formData);
    }
  }

  /** Opens the form on an existing alert. */
  function handleEdit(alert: ReportAlert) {
    setFormData(alertFormData(alert));
    setEditingAlert(alert);
    setIsAddingNew(true);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        dir="rtl"
        className="max-w-2xl max-h-[80vh] overflow-y-auto"
      >
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Bell className="h-5 w-5" />
            ניהול התראות
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {isAddingNew ? (
            <AlertFormPanel
              formData={formData}
              onChange={setFormData}
              isEditing={!!editingAlert}
              isSaving={createMutation.isPending || updateMutation.isPending}
              onSubmit={handleSubmit}
              onCancel={resetForm}
            />
          ) : (
            <Button
              variant="outline"
              className="w-full"
              onClick={() => setIsAddingNew(true)}
            >
              <Plus className="h-4 w-4 ml-2" />
              הוספת התראה חדשה
            </Button>
          )}

          <AlertsList
            alerts={alerts}
            isLoading={alertsQuery.isLoading}
            onToggle={(alert) =>
              updateMutation.mutate({
                id: alert.id,
                data: { is_active: !alert.is_active },
              })
            }
            onEdit={handleEdit}
            onDelete={(alert) => deleteMutation.mutate(alert.id)}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}
