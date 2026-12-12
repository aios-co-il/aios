import { useDroppable } from "@dnd-kit/core";
import { cn } from "@/lib/utils";
import type { SitemapColumn } from "../sitemap/buildSitemap";
import type { MenuModule } from "@/lib/menuStructure";
import { CardWithChildren } from "../column/CardWithChildren";
import { SectionHeader } from "../column/SectionHeader";

type Props = {
  column: SitemapColumn;
  onRenameSection: (newLabel: string) => void;
  onRenameTab: (newLabel: string) => void;
  onRenameModule: (mod: MenuModule, newLabel: string) => void;
  onToggleModuleVisibility: (mod: MenuModule, current: boolean) => void;
};

/** One sitemap column: its tab, section header and module cards. Drop target for modules. */
export function CategoryColumn({
  column,
  onRenameSection,
  onRenameModule,
  onToggleModuleVisibility,
}: Props) {
  const { setNodeRef, isOver } = useDroppable({
    id: column.id,
    data: column.tabId
      ? {
          type: "section",
          tabId: column.tabId,
          sectionLabel: column.sectionLabel,
        }
      : { type: "special", kind: column.isSpecial },
  });

  const sectionLabel = column.customSectionLabel || column.sectionLabel;
  const tabLabel = column.customTabLabel || column.tabLabel;

  return (
    <div
      ref={setNodeRef}
      data-column-id={column.id}
      className={cn(
        "flex flex-col rounded-lg border bg-muted/30 p-2 transition-colors",
        isOver && "bg-primary/10 border-primary",
      )}
      dir="rtl"
      style={{ minWidth: 180 }}
    >
      {/* Tab badge */}
      {!column.isSpecial && (
        <div className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground/70 mb-0.5">
          {tabLabel}
        </div>
      )}

      <SectionHeader
        column={column}
        sectionLabel={sectionLabel}
        onRenameSection={onRenameSection}
      />

      {/* Cards */}
      <div className="flex flex-col gap-1.5 min-h-[40px]">
        {column.modules.map((node) => (
          <CardWithChildren
            key={node.module.key}
            node={node}
            columnId={column.id}
            onRename={(newLabel) => onRenameModule(node.module, newLabel)}
            onToggleVisibility={() =>
              onToggleModuleVisibility(node.module, !node.hidden)
            }
          />
        ))}
        {column.modules.length === 0 && (
          <div className="text-[11px] text-muted-foreground/60 text-center py-2 italic">
            גרור לכאן מודול
          </div>
        )}
      </div>
    </div>
  );
}
