/* eslint-disable @typescript-eslint/no-explicit-any -- dnd-kit drop data */
import type { DragEndEvent } from "@dnd-kit/core";
import type { MenuModule, MenuTabId } from "@/lib/menuStructure";
import type { SitemapColumn } from "../sitemap/buildSitemap";

/** The sitemap actions a drop can trigger. */
type DropActions = {
  columns: Array<SitemapColumn>;
  moveModule: (
    mod: MenuModule,
    to: { tabId: MenuTabId; sectionLabel: string },
  ) => void;
  toggleVisibility: (mod: MenuModule, hidden: boolean) => void;
};

/** A dragged module dropped on a section moves there; dropped on "hidden" it is hidden. */
export function handleSitemapDrop(sitemap: DropActions, e: DragEndEvent) {
  const { active, over } = e;
  if (!over) {
    return;
  }
  const moduleKey = active.data.current?.moduleKey as string | undefined;
  if (!moduleKey) {
    return;
  }
  const overData = over.data.current as any;

  // Find the module def to send full info
  const node = sitemap.columns
    .flatMap((c) => c.modules)
    .find((n) => n.module.key === moduleKey);
  if (!node) {
    return;
  }

  if (overData?.type === "section") {
    sitemap.moveModule(node.module, {
      tabId: overData.tabId,
      sectionLabel: overData.sectionLabel,
    });
  } else if (overData?.type === "special" && overData.kind === "hidden") {
    // hide it
    if (!node.hidden) {
      sitemap.toggleVisibility(node.module, true);
    }
  }
}

/** The columns of each tab, and the orphans/hidden ones under "_special". */
export function groupColumnsByTab(
  columns: Array<SitemapColumn>,
): Map<string, Array<SitemapColumn>> {
  const columnsByTab = new Map<string, Array<SitemapColumn>>();
  for (const col of columns) {
    const k = col.tabId ?? "_special";
    const arr = columnsByTab.get(k) || [];
    arr.push(col);
    columnsByTab.set(k, arr);
  }
  return columnsByTab;
}
