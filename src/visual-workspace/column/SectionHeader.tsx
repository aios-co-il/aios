import { useState } from "react";
import { Pencil, Check, X } from "lucide-react";
import { cn } from "@/lib/utils";
import type { SitemapColumn } from "../sitemap/buildSitemap";

/** The column's section name with its count, renamed inline. */
export function SectionHeader({
  column,
  sectionLabel,
  onRenameSection,
}: {
  column: SitemapColumn;
  sectionLabel: string;
  onRenameSection: (newLabel: string) => void;
}) {
  const [editingSection, setEditingSection] = useState(false);
  const [draftSection, setDraftSection] = useState("");

  /** Saves the typed name and closes the editor. */
  function save() {
    onRenameSection(draftSection);
    setEditingSection(false);
  }

  return (
    <div className="flex items-center gap-1 mb-2 group">
      {editingSection && !column.isSpecial ? (
        <>
          <input
            autoFocus
            value={draftSection}
            onChange={(e) => setDraftSection(e.target.value)}
            className="flex-1 text-sm font-bold bg-background border rounded px-1.5 py-0.5 outline-none focus:ring-1 focus:ring-primary"
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                save();
              }
              if (e.key === "Escape") {
                setEditingSection(false);
              }
            }}
          />
          <button
            onClick={save}
            className="text-emerald-600 hover:text-emerald-700"
          >
            <Check className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={() => setEditingSection(false)}
            className="text-rose-600 hover:text-rose-700"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </>
      ) : (
        <>
          <h3
            className={cn(
              "flex-1 text-sm font-bold truncate",
              column.isSpecial === "orphans" && "text-amber-600",
              column.isSpecial === "hidden" && "text-muted-foreground",
            )}
          >
            {sectionLabel}
            <span className="mr-1 text-[10px] font-normal text-muted-foreground">
              ({column.modules.length})
            </span>
          </h3>
          {!column.isSpecial && (
            <button
              onClick={() => {
                setDraftSection(sectionLabel);
                setEditingSection(true);
              }}
              className="opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-foreground transition-opacity"
              title="ערוך שם קטגוריה"
            >
              <Pencil className="h-3 w-3" />
            </button>
          )}
        </>
      )}
    </div>
  );
}
