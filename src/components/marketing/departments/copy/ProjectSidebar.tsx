import { Loader2, Plus } from "lucide-react";
import type { ClientRow, CopyItem } from "./types";
import { Button } from "@/components/ui/button";
import type { ProjectActions } from "./useProjectActions";
import { ProjectSidebarRow } from "./ProjectSidebarRow";

/** Sidebar that lists the copy projects and opens the new-project dialog. */
export function ProjectSidebar({
  items,
  isLoading,
  clients,
  selectedId,
  projects,
  onSelect,
  onCreate,
}: {
  items: Array<CopyItem>;
  isLoading: boolean;
  clients: Array<ClientRow>;
  selectedId: string | null;
  projects: ProjectActions;
  onSelect: (id: string) => void;
  onCreate: () => void;
}) {
  return (
    <aside className="group/sidebar flex w-14 shrink-0 flex-col overflow-hidden border-e bg-background transition-[width] duration-200 ease-out hover:w-[280px] focus-within:w-[280px]">
      <div className="flex items-center gap-2 px-2 py-3 group-hover/sidebar:px-3 group-focus-within/sidebar:px-3">
        <Button
          className="h-9 w-full min-w-0 justify-center gap-2 rounded-lg bg-foreground text-background hover:bg-foreground/90 group-hover/sidebar:justify-start group-focus-within/sidebar:justify-start"
          onClick={onCreate}
          title="פרויקט חדש"
        >
          <Plus className="h-4 w-4 shrink-0" />
          <span className="hidden truncate group-hover/sidebar:inline group-focus-within/sidebar:inline">
            פרויקט חדש
          </span>
        </Button>
      </div>
      <div className="min-h-0 min-w-0 flex-1 overflow-y-auto overflow-x-hidden px-2 pb-3">
        <div className="hidden px-2 pb-2 text-[11px] font-medium uppercase tracking-wide text-muted-foreground group-hover/sidebar:block group-focus-within/sidebar:block">
          פרויקטים
        </div>
        {isLoading ? (
          <Loader2 className="mx-auto my-8 h-5 w-5 animate-spin text-muted-foreground" />
        ) : items.length === 0 ? (
          <p className="hidden px-3 py-8 text-center text-xs text-muted-foreground group-hover/sidebar:block group-focus-within/sidebar:block">
            אין פרויקטים עדיין. צרו אחד כמו אייג׳נט חדש.
          </p>
        ) : (
          items.map((item) => (
            <ProjectSidebarRow
              key={item.id}
              item={item}
              clients={clients}
              selectedId={selectedId}
              projects={projects}
              onSelect={onSelect}
            />
          ))
        )}
      </div>
    </aside>
  );
}
