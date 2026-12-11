import {
  Sidebar,
  SidebarContent,
  SidebarHeader,
} from "@/components/ui/sidebar";

/** Placeholder bars while the menu and permissions load. */
export function SidebarSkeleton() {
  return (
    <Sidebar
      collapsible="icon"
      side="right"
      className="text-sidebar-foreground"
    >
      <SidebarHeader className="border-b border-sidebar-border p-4">
        <div className="h-8 w-32 bg-muted animate-pulse rounded" />
      </SidebarHeader>
      <SidebarContent className="p-4 space-y-2">
        <div className="h-6 w-full bg-muted animate-pulse rounded" />
        <div className="h-6 w-4/5 bg-muted animate-pulse rounded" />
        <div className="h-6 w-3/5 bg-muted animate-pulse rounded" />
      </SidebarContent>
    </Sidebar>
  );
}
