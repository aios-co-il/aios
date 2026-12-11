import { Home } from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarMenu,
  useSidebar,
} from "@/components/ui/sidebar";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { useTenantPath } from "@/hooks/useTenantPath";
import { InstallAppButton } from "./sidebar/InstallAppButton";
import { SidebarCollapsedHeader } from "./sidebar/SidebarCollapsedHeader";
import { SidebarExpandedHeader } from "./sidebar/SidebarExpandedHeader";
import { SidebarNavItem } from "./sidebar/SidebarNavItem";
import { SidebarSectionGroup } from "./sidebar/SidebarSectionGroup";
import { SidebarSkeleton } from "./sidebar/SidebarSkeleton";
import { useSidebarActiveTab } from "./sidebar/useSidebarActiveTab";
import { useSidebarMenu } from "./sidebar/useSidebarMenu";
import { useSidebarTenants } from "./sidebar/useSidebarTenants";

/** The app's right-hand menu: tabs, their sections, and the home link. */
export function AppSidebar() {
  const { state, setOpenMobile, isMobile } = useSidebar();
  const { buildPath } = useTenantPath();
  const { tabs, filterItems, getLabel, isLoading } = useSidebarMenu();
  const { activeTab, setActiveTab } = useSidebarActiveTab();
  // Subscribed while collapsed too, so a new organization shows on reopening.
  const { userId } = useCurrentUser();
  const userTenants = useSidebarTenants(userId);
  const isCollapsed = !isMobile && state === "collapsed";

  if (isLoading) {
    // The same Sidebar root as below, so the mobile sheet stays mounted.
    return (
      <Sidebar
        collapsible="icon"
        side="right"
        className="text-sidebar-foreground"
      >
        <SidebarSkeleton />
      </Sidebar>
    );
  }

  // The admin tab lives in the header's menu (UserMenu), not in the sidebar.
  const sidebarTabs = tabs.filter((t) => t.id !== "admin");
  const activeMenuTab = tabs.find((t) => t.id === activeTab) || tabs[0];
  const tabProps = { tabs: sidebarTabs, activeTab, onTabChange: setActiveTab };

  /** On mobile the sidebar is a sheet; close it after navigating. */
  function handleLinkClick() {
    if (isMobile && setOpenMobile) {
      setOpenMobile(false);
    }
  }

  return (
    <Sidebar
      collapsible="icon"
      side="right"
      className="text-sidebar-foreground"
    >
      <SidebarHeader className="border-b border-sidebar-border">
        {isCollapsed ? (
          <SidebarCollapsedHeader {...tabProps} />
        ) : (
          <SidebarExpandedHeader
            {...tabProps}
            isMobile={isMobile}
            userTenants={userTenants}
          />
        )}
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarNavItem
                to={buildPath("home")}
                label="בית"
                icon={Home}
                isCollapsed={isCollapsed}
                onClick={handleLinkClick}
              />
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
        {activeMenuTab.sections.map((section) => {
          const visibleItems = filterItems(section.items);
          if (visibleItems.length === 0) {
            return null;
          }
          return (
            <SidebarSectionGroup
              key={section.label}
              label={section.label}
              items={visibleItems}
              getLabel={getLabel}
              isCollapsed={isCollapsed}
              onLinkClick={handleLinkClick}
            />
          );
        })}
      </SidebarContent>
      <InstallAppButton isCollapsed={isCollapsed} />
    </Sidebar>
  );
}
