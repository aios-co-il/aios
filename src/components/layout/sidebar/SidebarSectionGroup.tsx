import { ChevronDown } from "lucide-react";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
} from "@/components/ui/sidebar";
import { useTenantPath } from "@/hooks/useTenantPath";
import type { MenuSection } from "@/lib/menuStructure";
import { SidebarNavItem } from "./SidebarNavItem";

type Props = {
  label: string;
  items: MenuSection["items"];
  getLabel: (key: string, fallback: string) => string;
  isCollapsed: boolean;
  onLinkClick: () => void;
};

/** A collapsible section of module links, open by default. */
export function SidebarSectionGroup({
  label,
  items,
  getLabel,
  isCollapsed,
  onLinkClick,
}: Props) {
  const { buildPath } = useTenantPath();
  return (
    <Collapsible defaultOpen className="group/collapsible">
      <SidebarGroup>
        {!isCollapsed && (
          <SidebarGroupLabel asChild>
            <CollapsibleTrigger
              className="flex items-center gap-2 w-full hover:bg-accent/50 rounded-md px-2 py-1 text-xs font-semibold text-sidebar-foreground/80 uppercase tracking-wide"
              dir="rtl"
            >
              <ChevronDown className="h-3.5 w-3.5 transition-transform group-data-[state=open]/collapsible:rotate-180 ml-auto" />
              <span className="flex-1 text-right">{label}</span>
            </CollapsibleTrigger>
          </SidebarGroupLabel>
        )}
        <CollapsibleContent>
          <SidebarGroupContent>
            <SidebarMenu>
              {items.map((item) => (
                <SidebarNavItem
                  key={item.key}
                  to={buildPath(item.route)}
                  label={getLabel(item.key, item.label)}
                  icon={item.icon}
                  isCollapsed={isCollapsed}
                  onClick={onLinkClick}
                />
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </CollapsibleContent>
      </SidebarGroup>
    </Collapsible>
  );
}
