import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { CreateAgentDialog } from "../create-agent/CreateAgentDialog";
import { AgentInstructionField } from "./AgentInstructionField";
import { AgentOutputFormat } from "./AgentOutputFormat";
import { AgentPicker } from "./AgentPicker";
import { AgentSkinPicker } from "./AgentSkinPicker";
import { SelectedAgentSummary } from "./SelectedAgentSummary";
import type {
  AgentConfigChange,
  AgentStepSettings,
  FieldOption,
} from "./types";
import { useAgentSkins } from "./useAgentSkins";
import { useFlowAgents } from "./useFlowAgents";

/** Settings of a flow step run by one of the tenant's AI agents. */
export function AgentStepConfig({
  tenantId,
  configuration,
  onConfigChange,
  availableFields,
}: {
  tenantId: string | undefined;
  configuration: AgentStepSettings;
  onConfigChange: AgentConfigChange;
  availableFields: Array<FieldOption>;
}) {
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { data: agents, isLoading } = useFlowAgents(tenantId);
  const { data: skins } = useAgentSkins(tenantId);
  const selectedAgent = agents?.find((a) => a.id === configuration?.agent_id);
  const pinnedSkins: Array<string> = Array.isArray(configuration?.skin_slugs)
    ? configuration.skin_slugs
    : [];

  function toggleSkin(slug: string) {
    const next = pinnedSkins.includes(slug)
      ? pinnedSkins.filter((s) => s !== slug)
      : [...pinnedSkins, slug];
    onConfigChange("skin_slugs", next);
  }

  return (
    <div className="space-y-4">
      <AgentPicker
        agents={agents}
        isLoading={isLoading}
        value={configuration?.agent_id || ""}
        onChange={(v) => onConfigChange("agent_id", v)}
      />
      <Button
        variant="outline"
        className="w-full gap-2"
        onClick={() => setShowCreateDialog(true)}
      >
        <Plus className="h-4 w-4" />
        צור סוכן חדש
      </Button>
      {selectedAgent && <SelectedAgentSummary agent={selectedAgent} />}
      {selectedAgent && skins && skins.length > 0 && (
        <AgentSkinPicker
          skins={skins}
          pinned={pinnedSkins}
          onToggle={toggleSkin}
        />
      )}
      {selectedAgent && (
        <div className="space-y-2 border-t pt-4">
          <AgentInstructionField
            value={configuration?.step_instruction}
            availableFields={availableFields}
            onChange={(v) => onConfigChange("step_instruction", v)}
          />
          <AgentOutputFormat
            value={configuration?.output_format}
            onChange={(v) => onConfigChange("output_format", v)}
          />
        </div>
      )}
      <CreateAgentDialog
        open={showCreateDialog}
        onClose={() => setShowCreateDialog(false)}
        tenantId={tenantId}
        onCreated={(agentId: string) => {
          onConfigChange("agent_id", agentId);
          queryClient.invalidateQueries({ queryKey: ["ai-agents", tenantId] });
          setShowCreateDialog(false);
          toast({ title: "הסוכן נוצר בהצלחה!" });
        }}
      />
    </div>
  );
}
