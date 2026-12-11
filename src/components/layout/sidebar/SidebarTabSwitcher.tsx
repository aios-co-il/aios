import type { MenuTab } from "@/lib/menuStructure";

type Props = {
  tabs: Array<MenuTab>;
  activeTab: string;
  onTabChange: (tabId: string) => void;
};

/** The main tabs in one row, and the daily tab on its own row below them. */
export function SidebarTabSwitcher({ tabs, activeTab, onTabChange }: Props) {
  const dailyTab = tabs.find((t) => t.id === "daily");
  return (
    <>
      <div className="flex gap-1 bg-sidebar-accent/40 rounded-lg p-1">
        {tabs
          .filter((t) => t.id !== "daily")
          .map((tab) => {
            const TabIcon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => onTabChange(tab.id)}
                className={`flex-1 flex items-center justify-center gap-1 py-1.5 px-2 rounded-md text-xs font-medium transition-all ${
                  activeTab === tab.id
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "text-sidebar-foreground hover:bg-sidebar-accent"
                }`}
              >
                <TabIcon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
      </div>
      {dailyTab && (
        <DailyTabButton
          tab={dailyTab}
          isActive={activeTab === "daily"}
          onClick={() => onTabChange("daily")}
        />
      )}
    </>
  );
}

/** The daily-work tab, highlighted in the success color when not open. */
function DailyTabButton({
  tab,
  isActive,
  onClick,
}: {
  tab: MenuTab;
  isActive: boolean;
  onClick: () => void;
}) {
  const DailyIcon = tab.icon;
  return (
    <button
      onClick={onClick}
      className={`w-full flex items-center justify-center gap-2 py-1.5 px-3 rounded-lg text-xs font-semibold transition-all ${
        isActive
          ? "bg-primary text-primary-foreground shadow-sm"
          : "bg-success text-success-foreground hover:bg-success/80"
      }`}
    >
      <DailyIcon className="h-3.5 w-3.5" />
      <span>{tab.label}</span>
    </button>
  );
}
