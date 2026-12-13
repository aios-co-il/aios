import { useState } from "react";
import { Loader2, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCarmenAutomations } from "./automations/useCarmenAutomations";
import { CarmenAutomationItem } from "./automations/CarmenAutomationItem";
import { CarmenAutomationsStatus } from "./automations/CarmenAutomationsStatus";
import { CarmenFlowEditorDialog } from "./automations/CarmenFlowEditorDialog";

/** The tenant's Carmen WhatsApp automations, editable in place. */
export function CarmenAutomationsList({
  tenantId,
}: {
  tenantId: string | null;
}) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const { automationsQuery, toggleActive, createFlow, invalidateLists } =
    useCarmenAutomations(tenantId, setEditingId);

  /** Close the editor and refresh the lists it may have changed. */
  function closeEditor() {
    setEditingId(null);
    invalidateLists();
  }

  return (
    <div className="space-y-4" dir="rtl">
      <div className="space-y-1">
        <p className="text-sm text-muted-foreground">
          אוטומציות כרמן קובעות מתי כרמן פותחת שיחה ב-WhatsApp: באילו מילות
          הפעלה, דרך איזה חיבור WhatsApp, והאם האוטומציה פעילה. לחיצה על
          &quot;ערוך&quot; פותחת את עורך הפלוו כאן, בלי לצאת מהמסך.
        </p>
      </div>

      <div className="flex justify-end">
        <Button
          size="sm"
          onClick={() => createFlow.mutate()}
          disabled={!tenantId || createFlow.isPending}
        >
          {createFlow.isPending ? (
            <Loader2 className="h-4 w-4 ml-1 animate-spin" />
          ) : (
            <Plus className="h-4 w-4 ml-1" />
          )}
          אוטומציית כרמן חדשה
        </Button>
      </div>

      {renderBody()}

      <CarmenFlowEditorDialog automationId={editingId} onClose={closeEditor} />
    </div>
  );

  /** The list, or the status that stands in for it. */
  function renderBody() {
    const {
      data: automations = [],
      isLoading,
      isError,
      error,
      refetch,
    } = automationsQuery;

    if (!tenantId) {
      return <CarmenAutomationsStatus kind="no-tenant" />;
    }
    if (isLoading) {
      return <CarmenAutomationsStatus kind="loading" />;
    }
    if (isError) {
      return (
        <CarmenAutomationsStatus
          kind="error"
          error={error}
          onRetry={() => refetch()}
        />
      );
    }
    if (automations.length === 0) {
      return <CarmenAutomationsStatus kind="empty" />;
    }
    return (
      <ul className="space-y-2">
        {automations.map((automation) => (
          <CarmenAutomationItem
            key={automation.id}
            automation={automation}
            toggling={
              toggleActive.isPending &&
              toggleActive.variables?.id === automation.id
            }
            onToggle={(checked) =>
              toggleActive.mutate({ id: automation.id, active: checked })
            }
            onEdit={() => setEditingId(automation.id)}
          />
        ))}
      </ul>
    );
  }
}
