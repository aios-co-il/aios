import { mergeInputCount } from "./mergeInputCount";
import { memo } from "react";
import { cn } from "@/lib/utils";
import { getNodeIconConfig } from "../nodeIcons";
import { ACTION_TYPE_LABELS } from "./actionTypeLabels";
import { ActionPreview } from "./ActionPreview";
import { InputHandles } from "./InputHandles";
import { NodeHeader } from "./NodeHeader";
import { OutputHandles } from "./OutputHandles";
import { StepDetails } from "./StepDetails";
import { STEP_TYPE_STATIC, isLogicStep } from "./stepTypeStyles";
import type { RFNodeData } from "./types";

/** React Flow node of one automation step. */
export const FlowNodeRF = memo(function FlowNodeRF({
  data,
  selected,
}: {
  data: RFNodeData;
  selected?: boolean;
}) {
  const { nodeData, onSelect } = data;
  const iconConfig = getNodeIconConfig(
    nodeData.step_type,
    nodeData.action_type,
  );
  const staticConfig =
    STEP_TYPE_STATIC[nodeData.step_type] || STEP_TYPE_STATIC.action;
  // Flow-logic steps take the step type's look; others take their icon's.
  const isLogicNode = isLogicStep(nodeData.step_type);
  const nodeColor = isLogicNode ? staticConfig.color : iconConfig.color;
  const switchBranches = nodeData.switch_branches?.length
    ? nodeData.switch_branches
    : ["ברירת מחדל"];
  const inputCount = mergeInputCount(nodeData.configuration?.input_count);
  const displayLabel =
    nodeData.label ||
    ACTION_TYPE_LABELS[nodeData.action_type || ""] ||
    ACTION_TYPE_LABELS[nodeData.step_type] ||
    staticConfig.label ||
    "הגדר צעד";

  return (
    <div
      className={cn(
        "w-[240px] rounded-xl border-2 shadow-lg cursor-pointer transition-all select-none relative overflow-hidden",
        isLogicNode ? staticConfig.bgClass : "border-2",
        selected && "ring-2 ring-primary ring-offset-2 ring-offset-background",
      )}
      style={
        !isLogicNode
          ? {
              borderColor: iconConfig.borderColor,
              backgroundColor: iconConfig.bgColor,
            }
          : undefined
      }
      onClick={() => onSelect(nodeData.id)}
    >
      <InputHandles
        node={nodeData}
        color={nodeColor}
        mergeInputCount={inputCount}
      />
      <NodeHeader
        data={data}
        iconConfig={iconConfig}
        isLogicNode={isLogicNode}
        headerClass={staticConfig.headerClass}
        badge={staticConfig.label}
      />
      <div className="px-3 py-2.5 space-y-1">
        <p className="text-sm font-semibold truncate leading-tight">
          {displayLabel}
        </p>
        <StepDetails
          node={nodeData}
          switchBranches={switchBranches}
          mergeInputCount={inputCount}
        />
        <ActionPreview node={nodeData} />
      </div>
      <OutputHandles
        node={nodeData}
        color={nodeColor}
        switchBranches={switchBranches}
      />
    </div>
  );
});
