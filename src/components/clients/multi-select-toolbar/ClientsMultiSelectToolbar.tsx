/** The bar shown over the clients table while clients are selected: bulk status, agency and delete. */
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { X, CheckSquare, Trash2, RefreshCw, Building2 } from "lucide-react";
import { BulkPickPopover } from "./BulkPickPopover";
import { DeleteClientsDialog } from "./DeleteClientsDialog";
import { STATUS_OPTIONS } from "./bulkStatusOptions";
import { useBulkAgencies } from "./useBulkAgencies";
import { useClientBulkMutations } from "./useClientBulkMutations";

interface ClientsMultiSelectToolbarProps {
  selectedIds: Array<string>;
  onClearSelection: () => void;
  onSelectAll?: () => void;
  totalCount: number;
  tenantId?: string | null;
}

export function ClientsMultiSelectToolbar({
  selectedIds,
  onClearSelection,
  onSelectAll,
  totalCount,
  tenantId,
}: ClientsMultiSelectToolbarProps) {
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const agencies = useBulkAgencies(tenantId);
  const { changeAgency, updateStatus, deleteSelected } = useClientBulkMutations(
    {
      selectedIds,
      tenantId,
      onClearSelection,
      onDeleted: () => setShowDeleteConfirm(false),
    },
  );

  return (
    <>
      <div
        className="flex items-center gap-2 p-2 bg-primary/10 rounded-lg flex-wrap"
        dir="rtl"
      >
        <span className="text-sm font-medium">
          {selectedIds.length} נבחרו מתוך {totalCount}
        </span>

        <div className="flex items-center gap-1 flex-wrap">
          {onSelectAll && (
            <Button size="sm" variant="ghost" onClick={onSelectAll}>
              <CheckSquare className="h-4 w-4 ml-1" />
              בחר הכל
            </Button>
          )}

          <BulkPickPopover
            icon={<RefreshCw className="h-4 w-4 ml-1" />}
            label="שנה סטטוס"
            choices={STATUS_OPTIONS.map((opt) => ({
              key: opt.value,
              onPick: () => updateStatus.mutate(opt.value),
              content: (
                <>
                  <div className={`w-2.5 h-2.5 rounded-full ${opt.color}`} />
                  <span className="text-sm">{opt.label}</span>
                </>
              ),
            }))}
          />

          <BulkPickPopover
            icon={<Building2 className="h-4 w-4 ml-1" />}
            label="שנה סוכנות"
            choices={agencies.map((agency) => ({
              key: agency.id,
              onPick: () => changeAgency.mutate(agency.id),
              content: <span className="text-sm">{agency.name}</span>,
            }))}
          />

          <Button
            size="sm"
            variant="ghost"
            className="text-destructive hover:text-destructive hover:bg-destructive/10"
            onClick={() => setShowDeleteConfirm(true)}
          >
            <Trash2 className="h-4 w-4 ml-1" />
            מחק
          </Button>

          <Button size="sm" variant="ghost" onClick={onClearSelection}>
            <X className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <DeleteClientsDialog
        open={showDeleteConfirm}
        onOpenChange={setShowDeleteConfirm}
        count={selectedIds.length}
        pending={deleteSelected.isPending}
        onConfirm={() => deleteSelected.mutate()}
      />
    </>
  );
}
