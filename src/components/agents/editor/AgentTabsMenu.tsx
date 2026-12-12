import { Crown, Settings, ListTodo, ChevronDown } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useTenantPath } from "@/hooks/useTenantPath";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { activeTabLabel, type AgentTabGroup } from "./agentTabGroups";

/** The settings-tab menu, and the links to Carmen's screen and agent tasks. */
export function AgentTabsMenu({
  groups,
  initial,
  selectTab,
  carmen,
  embedded,
}: {
  groups: Array<AgentTabGroup>;
  initial: string;
  selectTab: (v: string) => void;
  carmen: boolean;
  embedded: boolean;
}) {
  const navigate = useNavigate();
  const { buildPath } = useTenantPath();
  const activeLabel = activeTabLabel(groups, initial);

  return (
    <div className="mx-4 mt-3 flex items-center gap-2 flex-wrap">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="sm" className="gap-2">
            <Settings className="h-4 w-4" />
            <span>הגדרות סוכן · {activeLabel}</span>
            <ChevronDown className="h-4 w-4 opacity-60" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-64 bg-popover z-[100]">
          {groups.map((g, gi) => (
            <div key={g.label}>
              {gi > 0 && <DropdownMenuSeparator />}
              <DropdownMenuLabel className="text-xs text-muted-foreground">
                {g.label}
              </DropdownMenuLabel>
              {g.items.map((it) => (
                <DropdownMenuItem
                  key={it.value}
                  onSelect={() => selectTab(it.value)}
                  className={
                    it.value === initial ? "bg-accent font-medium" : ""
                  }
                >
                  {it.label}
                </DropdownMenuItem>
              ))}
            </div>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>

      {/* These navigate to other routes — hidden when embedded in Carmen's screen. */}
      {!embedded && carmen && (
        <Button
          variant="default"
          size="sm"
          className="gap-2"
          onClick={() => navigate(buildPath("/command-center?settings="))}
        >
          <Crown className="h-4 w-4" />
          מסך כרמן (הכל במקום אחד)
        </Button>
      )}
      {!embedded && (
        <Button
          variant={carmen ? "outline" : "default"}
          size="sm"
          className="gap-2"
          onClick={() => navigate(buildPath("/agent-tasks"))}
        >
          <ListTodo className="h-4 w-4" />
          משימות סוכן
        </Button>
      )}
    </div>
  );
}
