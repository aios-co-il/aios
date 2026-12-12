import {
  DndContext,
  PointerSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { useSitemap } from "../hooks/useSitemap";
import { CategoryColumn } from "./CategoryColumn";
import { MENU_TABS, type MenuTabId } from "@/lib/menuStructure";
import { useState } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { groupColumnsByTab, handleSitemapDrop } from "../tree/sitemapDrop";
import { TabHeader } from "../tree/TabHeader";

/** The menu as columns per tab: rename tabs, sections and modules, drag modules between sections. */
export function SitemapTree() {
  const sitemap = useSitemap();
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
  );
  const [editingTab, setEditingTab] = useState<MenuTabId | null>(null);
  const [draftTab, setDraftTab] = useState("");

  if (!sitemap.isReady) {
    return (
      <div className="p-6 grid grid-cols-3 gap-3">
        <Skeleton className="h-40" />
        <Skeleton className="h-40" />
        <Skeleton className="h-40" />
      </div>
    );
  }

  const columnsByTab = groupColumnsByTab(sitemap.columns);

  /** Saves the typed tab name and closes the editor. */
  function saveTab(tabId: MenuTabId) {
    sitemap.renameTab(tabId, draftTab);
    setEditingTab(null);
  }

  return (
    <DndContext
      sensors={sensors}
      onDragEnd={(e) => handleSitemapDrop(sitemap, e)}
    >
      <div className="p-4 space-y-6" dir="rtl">
        {MENU_TABS.map((tab) => {
          const cols = columnsByTab.get(tab.id) || [];
          const tabLabel = cols[0]?.customTabLabel || tab.label;
          return (
            <div key={tab.id} className="space-y-2">
              <TabHeader
                tab={tab}
                tabLabel={tabLabel}
                editing={editingTab === tab.id}
                draft={draftTab}
                onDraft={setDraftTab}
                onStart={() => {
                  setDraftTab(tabLabel);
                  setEditingTab(tab.id);
                }}
                onSave={() => saveTab(tab.id)}
                onCancel={() => setEditingTab(null)}
              />
              <div
                className="grid gap-3"
                style={{
                  gridTemplateColumns: `repeat(${Math.max(cols.length, 1)}, minmax(180px, 1fr))`,
                }}
              >
                {cols.map((col) => (
                  <CategoryColumn
                    key={col.id}
                    column={col}
                    onRenameSection={(label) =>
                      sitemap.renameSection(tab.id, col.sectionLabel, label)
                    }
                    onRenameTab={(label) => sitemap.renameTab(tab.id, label)}
                    onRenameModule={(mod, label) =>
                      sitemap.renameModule(mod, label)
                    }
                    onToggleModuleVisibility={(mod, current) =>
                      sitemap.toggleVisibility(mod, current)
                    }
                  />
                ))}
              </div>
            </div>
          );
        })}

        {/* Special columns: orphans + hidden */}
        <div className="space-y-2 pt-4 border-t">
          <h2 className="text-lg font-bold text-muted-foreground">
            מחוץ לתפריט הראשי
          </h2>
          <div className="grid gap-3 grid-cols-1 md:grid-cols-2">
            {(columnsByTab.get("_special") || []).map((col) => (
              <CategoryColumn
                key={col.id}
                column={col}
                onRenameSection={() => {}}
                onRenameTab={() => {}}
                onRenameModule={(mod, label) =>
                  sitemap.renameModule(mod, label)
                }
                onToggleModuleVisibility={(mod, current) =>
                  sitemap.toggleVisibility(mod, current)
                }
              />
            ))}
          </div>
        </div>
      </div>
    </DndContext>
  );
}
