import type { MenuTab } from "@/lib/menuStructure";
import { SidebarAgencyPicker } from "./SidebarAgencyPicker";
import { SidebarLogo } from "./SidebarLogo";
import { SidebarTabSwitcher } from "./SidebarTabSwitcher";
import { SidebarTenantPicker } from "./SidebarTenantPicker";
import type { SidebarTenant } from "./useSidebarTenants";

type Props = {
  tabs: Array<MenuTab>;
  activeTab: string;
  onTabChange: (tabId: string) => void;
  isMobile: boolean;
  userTenants: Array<SidebarTenant> | undefined;
};

/** The full header: organization and agency pickers, logo and tab switcher. */
export function SidebarExpandedHeader({
  isMobile,
  userTenants,
  ...tabProps
}: Props) {
  return (
    <div className="flex flex-col gap-2 px-2 py-2" dir="rtl">
      <div className="flex items-start justify-end gap-2">
        <div className="flex min-w-0 flex-1 flex-col items-stretch gap-1.5">
          <SidebarTenantPicker userTenants={userTenants} />
          {isMobile && <SidebarAgencyPicker />}
        </div>
        <SidebarLogo className="h-8 w-8 shrink-0 object-contain" />
      </div>
      <SidebarTabSwitcher {...tabProps} />
    </div>
  );
}
