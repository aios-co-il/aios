import { Pencil, Check, X } from "lucide-react";
import type { MenuTab } from "@/lib/menuStructure";

/** A tab's icon and name, renamed inline (one tab at a time, state held by the tree). */
export function TabHeader({
  tab,
  tabLabel,
  editing,
  draft,
  onDraft,
  onStart,
  onSave,
  onCancel,
}: {
  tab: MenuTab;
  tabLabel: string;
  editing: boolean;
  draft: string;
  onDraft: (v: string) => void;
  onStart: () => void;
  onSave: () => void;
  onCancel: () => void;
}) {
  const TabIcon = tab.icon;
  return (
    <div className="flex items-center gap-2 group">
      <TabIcon className="h-5 w-5 text-primary" />
      {editing ? (
        <>
          <input
            autoFocus
            value={draft}
            onChange={(e) => onDraft(e.target.value)}
            className="text-lg font-bold bg-background border rounded px-2 py-0.5 outline-none focus:ring-1 focus:ring-primary"
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                onSave();
              }
              if (e.key === "Escape") {
                onCancel();
              }
            }}
          />
          <button onClick={onSave} className="text-emerald-600">
            <Check className="h-4 w-4" />
          </button>
          <button onClick={onCancel} className="text-rose-600">
            <X className="h-4 w-4" />
          </button>
        </>
      ) : (
        <>
          <h2 className="text-lg font-bold">{tabLabel}</h2>
          <button
            onClick={onStart}
            className="opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-foreground transition-opacity"
            title="ערוך שם תפריט"
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>
        </>
      )}
    </div>
  );
}
