import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import type { MenuTab } from "@/lib/menuStructure";
import { SidebarLogo } from "./SidebarLogo";

type Props = {
  tabs: Array<MenuTab>;
  activeTab: string;
  onTabChange: (tabId: string) => void;
};

/** The icon-only header: logo and one icon per tab. */
export function SidebarCollapsedHeader({
  tabs,
  activeTab,
  onTabChange,
}: Props) {
  return (
    <div className="flex flex-col items-center gap-2 py-2">
      <SidebarLogo className="h-8 w-8 object-contain" />
      {tabs.map((tab) => {
        const TabIcon = tab.icon;
        return (
          <Tooltip key={tab.id}>
            <TooltipTrigger asChild>
              <button
                onClick={() => onTabChange(tab.id)}
                className={`p-2 rounded-md transition-colors ${
                  activeTab === tab.id
                    ? "bg-primary text-primary-foreground"
                    : "hover:bg-sidebar-accent"
                }`}
              >
                <TabIcon className="h-4 w-4" />
              </button>
            </TooltipTrigger>
            <TooltipContent side="left">{tab.label}</TooltipContent>
          </Tooltip>
        );
      })}
    </div>
  );
}
