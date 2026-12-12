import { useState } from "react";
import { Check } from "lucide-react";
import { ModuleCard } from "../components/ModuleCard";
import type { SitemapNode } from "../sitemap/buildSitemap";
import { ModuleChildren } from "./ModuleChildren";

/** A module card, renamed inline, with its sub-pages below it. */
export function CardWithChildren({
  node,
  columnId,
  onRename,
  onToggleVisibility,
}: {
  node: SitemapNode;
  columnId: string;
  onRename: (l: string) => void;
  onToggleVisibility: () => void;
}) {
  const [renaming, setRenaming] = useState(false);
  const [draft, setDraft] = useState("");

  /** Saves the typed name and closes the editor. */
  function save() {
    onRename(draft);
    setRenaming(false);
  }

  return (
    <div className="flex flex-col">
      {renaming ? (
        <div
          className="flex items-center gap-1 px-1.5 py-1 bg-card border rounded-md"
          style={{ width: 148 }}
        >
          <input
            autoFocus
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            className="flex-1 text-xs bg-transparent outline-none"
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                save();
              }
              if (e.key === "Escape") {
                setRenaming(false);
              }
            }}
          />
          <button onClick={save} className="text-emerald-600">
            <Check className="h-3 w-3" />
          </button>
        </div>
      ) : (
        <ModuleCard
          node={node}
          cardId={`${columnId}::${node.module.key}`}
          onRename={() => {
            setDraft(node.customLabel || node.module.label);
            setRenaming(true);
          }}
          onToggleVisibility={onToggleVisibility}
        />
      )}
      {node.children.length > 0 && <ModuleChildren items={node.children} />}
    </div>
  );
}
