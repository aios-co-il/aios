import { useState } from "react";
import type { Tables } from "@/integrations/supabase/types";
import { useSearchParams } from "react-router-dom";
import { Tabs } from "@/components/ui/tabs";
import { agentTabGroups } from "./agentTabGroups";
import { AgentTabsMenu } from "./AgentTabsMenu";
import { AgentTabPanels } from "./AgentTabPanels";
import { isCarmenAgentRow } from "../../../../supabase/functions/_shared/carmen/carmen-agent.ts";

/**
 * The agent's settings tabs. The selected tab lives in the URL (?tab=), or,
 * when embedded or controlled, in local state / the host.
 */
export function AgentTabsWithUrl({
  agent,
  embedded = false,
  tab,
  onTabChange,
  onManageKeys,
}: {
  agent: Tables<"ai_agents">;
  embedded?: boolean;
  tab?: string;
  onTabChange?: (tab: string) => void;
  onManageKeys?: () => void;
}) {
  const [params, setParams] = useSearchParams();
  const carmen = isCarmenAgentRow(agent);
  // Embedded (or explicitly controlled) tabs never read/write the URL, so the
  // host route's query string is left alone.
  const controlled = embedded || tab !== undefined;
  const [localTab, setLocalTab] = useState(tab ?? "profile");
  const initial = controlled
    ? (tab ?? localTab)
    : params.get("tab") || "profile";
  function selectTab(v: string) {
    if (controlled) {
      if (tab === undefined) {
        setLocalTab(v);
      }
      onTabChange?.(v);
      return;
    }
    params.set("tab", v);
    setParams(params, { replace: true });
  }

  return (
    <Tabs
      value={initial}
      onValueChange={selectTab}
      className={
        embedded ? "flex flex-col" : "flex-1 flex flex-col overflow-hidden"
      }
    >
      <AgentTabsMenu
        groups={agentTabGroups(carmen)}
        initial={initial}
        selectTab={selectTab}
        carmen={carmen}
        embedded={embedded}
      />
      <div className={embedded ? "p-4" : "flex-1 overflow-auto p-4"}>
        <AgentTabPanels
          agent={agent}
          carmen={carmen}
          embedded={embedded}
          onManageKeys={onManageKeys}
        />
      </div>
    </Tabs>
  );
}
