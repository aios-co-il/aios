import type { Tables } from "@/integrations/supabase/types";
import { AgentEditorHeader } from "./editor/AgentEditorHeader";
import { AgentTabsWithUrl } from "./editor/AgentTabsWithUrl";
import { isCarmenAgentRow } from "../../../supabase/functions/_shared/carmen/carmen-agent.ts";

export interface AgentEditorProps {
  agent: Tables<"ai_agents">;
  /**
   * Render inside a host panel (Carmen's screen). Tabs use local/controlled
   * state instead of the URL ?tab= param, buttons that navigate to other routes
   * are hidden, and the layout is content-height (the host owns scrolling).
   */
  embedded?: boolean;
  /** Controlled active tab (e.g. "profile", "runs"). Puts tabs in controlled mode. */
  tab?: string;
  /** Called when the user picks a tab in controlled/embedded mode. */
  onTabChange?: (tab: string) => void;
  /** Replaces navigation to /llm-settings from the brain selectors. */
  onManageKeys?: () => void;
}

export function AgentEditor({
  agent,
  embedded = false,
  tab,
  onTabChange,
  onManageKeys,
}: AgentEditorProps) {
  return (
    <div
      className={
        embedded
          ? "flex flex-col"
          : "flex-1 flex flex-col h-full overflow-hidden"
      }
    >
      <AgentEditorHeader
        agent={agent}
        carmen={isCarmenAgentRow(agent)}
        onManageKeys={onManageKeys}
      />
      <AgentTabsWithUrl
        agent={agent}
        embedded={embedded}
        tab={tab}
        onTabChange={onTabChange}
        onManageKeys={onManageKeys}
      />
    </div>
  );
}
