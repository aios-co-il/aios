import type { Tables } from "@/integrations/supabase/types";
import { Plug, Sparkles } from "lucide-react";
import { useCurrentTenant } from "@/hooks/useCurrentTenant";
import {
  useAccessIntegrations,
  useAccessSkins,
} from "./agent-access/useAgentAccessData";
import { useAccessDenylists } from "./agent-access/useAccessDenylists";
import { AccessSaveBar } from "./agent-access/AccessSaveBar";
import { AccessToolsCard } from "./agent-access/AccessToolsCard";
import { AccessListCard } from "./agent-access/AccessListCard";

// Access control tab for any agent — embedded inside AgentEditor.
// Default = everything ON; turning a switch OFF adds the item to the matching
// denylist on ai_agents (disabled_tools / disabled_skins / disabled_integrations),
// which run-ai-agent subtracts at runtime.

export function AgentAccessTab({ agent }: { agent: Tables<"ai_agents"> }) {
  const { tenantId } = useCurrentTenant();
  const lists = useAccessDenylists(agent, tenantId);
  const { data: skins } = useAccessSkins(tenantId);
  const { data: integrations } = useAccessIntegrations(agent.id, tenantId);
  const totalOff =
    lists.offTools.size + lists.offSkins.size + lists.offIntegrations.size;

  return (
    <div className="space-y-4 max-w-4xl" dir="rtl">
      <AccessSaveBar
        onSave={() => lists.save.mutate()}
        saving={lists.save.isPending}
        totalOff={totalOff}
      />

      {/* Content-height: the hosting page/panel owns scrolling (no viewport-height nesting). */}
      <div>
        <div className="grid gap-4 md:grid-cols-2 pl-2">
          <AccessToolsCard off={lists.offTools} onToggle={lists.toggleTool} />
          <AccessListCard
            title={
              <>
                <Sparkles className="h-4 w-4 text-orange-500" />
                סקינז
              </>
            }
            items={(skins || []).map((s) => ({
              key: s.slug,
              name: s.slug,
              label: s.name,
              sub: s.slug,
            }))}
            off={lists.offSkins}
            onToggle={lists.toggleSkin}
            empty="אין סקינז."
          />
          <AccessListCard
            title={
              <>
                <Plug className="h-4 w-4 text-blue-500" />
                אינטגרציות (MCP)
              </>
            }
            items={(integrations || []).map((c) => ({
              key: c.id,
              name: c.name,
              label: c.name,
              sub: c.state,
            }))}
            off={lists.offIntegrations}
            onToggle={lists.toggleIntegration}
            empty="אין חיבורי MCP. חיבורים יופיעו כאן אוטומטית."
          />
        </div>
      </div>
    </div>
  );
}
