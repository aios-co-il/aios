import type { ComponentType } from "react";
import { NavLink } from "react-router-dom";
import { SidebarMenuButton, SidebarMenuItem } from "@/components/ui/sidebar";

type Props = {
  to: string;
  label: string;
  icon: ComponentType<{ className?: string }>;
  isCollapsed: boolean;
  onClick: () => void;
};

/** One sidebar link; collapsed, it shows only the icon with a tooltip. */
export function SidebarNavItem({
  to,
  label,
  icon: Icon,
  isCollapsed,
  onClick,
}: Props) {
  return (
    <SidebarMenuItem>
      <SidebarMenuButton asChild tooltip={isCollapsed ? label : undefined}>
        <NavLink
          to={to}
          onClick={onClick}
          className={({ isActive }) =>
            isActive
              ? "flex items-center gap-2 w-full bg-sidebar-accent text-sidebar-accent-foreground"
              : "flex items-center gap-2 w-full hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
          }
          dir="rtl"
        >
          {!isCollapsed && <span className="flex-1 text-right">{label}</span>}
          <Icon className="h-4 w-4" />
        </NavLink>
      </SidebarMenuButton>
    </SidebarMenuItem>
  );
}
