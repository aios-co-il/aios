import type { KeyboardEvent } from "react";
import { cn } from "@/lib/utils";
import { MODULE_PANEL_ID, moduleTabId } from "./moduleTabIds";
import { SYSTEM_MODULES } from "./systemModules";

interface ModuleTabsProps {
  activeKey: string;
  onSelect: (key: string) => void;
}

/** Module picker: two scrolling rows on phones, a side list from `md` up. */
export function ModuleTabs({ activeKey, onSelect }: ModuleTabsProps) {
  /** Moves focus and selection together, as the tabs pattern expects. */
  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const current = SYSTEM_MODULES.findIndex(
      (module) => module.key === activeKey,
    );
    const next = tabIndexAfterKey(event.key, current, SYSTEM_MODULES.length);
    if (next === null) {
      return;
    }
    event.preventDefault();
    const key = SYSTEM_MODULES[next].key;
    onSelect(key);
    document.getElementById(moduleTabId(key))?.focus();
  }

  return (
    <div
      role="tablist"
      aria-label="מודולים במערכת"
      onKeyDown={handleKeyDown}
      className="grid auto-cols-max grid-flow-col grid-rows-2 gap-1.5 overflow-x-auto border-b p-2.5 md:flex md:w-60 md:shrink-0 md:flex-col md:border-b-0 md:border-e md:p-4"
    >
      {SYSTEM_MODULES.map((module) => (
        <button
          key={module.key}
          id={moduleTabId(module.key)}
          type="button"
          role="tab"
          aria-selected={module.key === activeKey}
          aria-controls={MODULE_PANEL_ID}
          tabIndex={module.key === activeKey ? 0 : -1}
          onClick={() => onSelect(module.key)}
          className={cn(
            "whitespace-nowrap rounded-xl px-3.5 py-2.5 text-start text-sm font-medium transition-colors md:text-base",
            module.key === activeKey
              ? "bg-foreground font-bold text-background"
              : "bg-muted/60 text-muted-foreground hover:bg-muted md:bg-transparent",
          )}
        >
          {module.label}
        </button>
      ))}
    </div>
  );
}

/**
 * The tab a key press lands on, or null for keys the list ignores.
 * The page reads right to left, so the left arrow goes forward.
 */
function tabIndexAfterKey(key: string, current: number, count: number) {
  switch (key) {
    case "ArrowLeft":
    case "ArrowDown":
      return (current + 1) % count;
    case "ArrowRight":
    case "ArrowUp":
      return (current - 1 + count) % count;
    case "Home":
      return 0;
    case "End":
      return count - 1;
    default:
      return null;
  }
}
