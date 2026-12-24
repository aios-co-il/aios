import { PanelRightClose, PanelRightOpen } from "lucide-react";
import { ClientSelector } from "@/components/marketing/ClientSelector";
import type { MarketingClientFilter } from "@/components/marketing/clientFilter";
import { WorkshopAssignControl } from "@/components/workshop/WorkshopAssignControl";
import type { WorkshopListRow } from "@/components/workshop/workshopProjectList";
import { Button } from "@/components/ui/button";

export function CarmenWorkshopHeader({
  assignBusy,
  board,
  clientFilter,
  onAssign,
  onOpenClientCard,
  onSelectClient,
  onToggleProjects,
  projectsOpen,
  selected,
  showClientCard,
  tenantId,
  viewClientId,
  viewClientName,
}: {
  assignBusy: boolean;
  board: WorkshopListRow | null;
  clientFilter: MarketingClientFilter;
  onAssign: (clientId: string | null) => void;
  onOpenClientCard: () => void;
  onSelectClient: (filter: MarketingClientFilter) => void;
  onToggleProjects: () => void;
  projectsOpen: boolean;
  selected: WorkshopListRow | null;
  showClientCard: boolean;
  tenantId: string | undefined;
  viewClientId: string | null;
  viewClientName: string | null;
}) {
  return (
    <header className="flex shrink-0 flex-wrap items-center gap-3 border-b px-3 py-2 md:px-4 md:py-3">
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="h-8 shrink-0 gap-1.5"
        aria-expanded={projectsOpen}
        onClick={onToggleProjects}
      >
        {projectsOpen ? (
          <PanelRightClose className="h-4 w-4" />
        ) : (
          <PanelRightOpen className="h-4 w-4" />
        )}
        פרויקטים
      </Button>
      <div className="min-w-0">
        <h1 className="truncate text-base font-semibold md:text-lg">
          הסדנה של כרמן
        </h1>
        <p className="truncate text-xs text-muted-foreground">
          {selected
            ? selected.title?.trim() || "ללא שם"
            : showClientCard
              ? (viewClientName ?? "כרטיס לקוח")
              : "פרויקט חדש"}
        </p>
      </div>
      <div className="ms-auto flex flex-wrap items-center gap-2">
        {viewClientId && !showClientCard ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-8"
            onClick={onOpenClientCard}
          >
            כרטיס לקוח
          </Button>
        ) : null}
        <ClientSelector
          tenantId={tenantId}
          value={clientFilter}
          valueLabel={viewClientId ? (viewClientName ?? "לקוח") : null}
          onChange={onSelectClient}
          allowGeneral
          allowAllClients
          generalLabel="ללא לקוח"
        />
        {board ? (
          <WorkshopAssignControl
            tenantId={tenantId}
            item={board}
            busy={assignBusy}
            onAssign={onAssign}
          />
        ) : null}
      </div>
    </header>
  );
}
