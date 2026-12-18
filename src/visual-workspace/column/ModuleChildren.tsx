import type { MenuModule } from "@/lib/menuStructure";

/** The sub-pages of a module, listed under its card. */
export function ModuleChildren({ items }: { items: Array<MenuModule> }) {
  return (
    <div className="mr-3 mt-0.5 flex flex-col gap-0.5 border-r border-dashed border-muted-foreground/30 pr-2">
      {items.map((child) => {
        const ChildIcon = child.icon;
        return (
          <div
            key={child.key}
            className="flex items-center gap-1 text-[10px] text-muted-foreground"
            title={child.route}
          >
            <ChildIcon className="h-2.5 w-2.5" />
            <span className="truncate">{child.label}</span>
          </div>
        );
      })}
    </div>
  );
}
