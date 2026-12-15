import { GripVertical, Trash2, Unlink } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { NodeIconDisplay, type NodeIconConfig } from "../nodeIcons";
import type { RFNodeData } from "./types";

const CARMEN_IMAGE_URL =
  "https://d2xsxph8kpxj0f.cloudfront.net/310419663030948028/XGJWpzb5zh76ZdoV37Q3K8/carmen-icon-CyF3DNNJ8Z9Uhfz7EpYJcQ.webp";

interface NodeHeaderProps {
  data: RFNodeData;
  iconConfig: NodeIconConfig;
  isLogicNode: boolean;
  headerClass: string;
  badge: string;
}

/** Top strip: drag grip, icon, step type badge, disconnect and delete. */
export function NodeHeader({
  data,
  iconConfig,
  isLogicNode,
  headerClass,
  badge,
}: NodeHeaderProps) {
  const { nodeData, onDelete, onDisconnect } = data;
  const isAgent =
    nodeData.step_type === "agent" || nodeData.action_type === "agent";
  return (
    <div
      className={cn(
        "flex items-center gap-2 px-3 py-2 rounded-t-[10px]",
        isLogicNode ? headerClass : undefined,
      )}
      style={
        !isLogicNode
          ? {
              backgroundColor: iconConfig.bgColor,
              borderBottom: `1px solid ${iconConfig.borderColor}`,
            }
          : undefined
      }
    >
      <GripVertical className="h-3.5 w-3.5 text-muted-foreground cursor-grab shrink-0" />
      <div className="shrink-0 flex items-center justify-center w-6 h-6">
        <NodeIconDisplay
          stepType={nodeData.step_type}
          actionType={nodeData.action_type}
          size={20}
          carmenImageUrl={isAgent ? CARMEN_IMAGE_URL : undefined}
        />
      </div>
      <span
        className="text-xs font-semibold flex-1 truncate"
        style={{ color: isLogicNode ? undefined : iconConfig.color }}
      >
        {badge}
      </span>
      {nodeData.step_type !== "trigger" &&
        nodeData.parent_step_id &&
        onDisconnect && (
          <Button
            variant="ghost"
            size="icon"
            className="h-5 w-5 hover:bg-orange-500/20"
            title="נתק שלב"
            onClick={(e) => {
              e.stopPropagation();
              onDisconnect(nodeData.id);
            }}
          >
            <Unlink className="h-3 w-3 text-orange-500" />
          </Button>
        )}
      <Button
        variant="ghost"
        size="icon"
        className="h-5 w-5 hover:bg-destructive/20"
        onClick={(e) => {
          e.stopPropagation();
          onDelete(nodeData.id);
        }}
      >
        <Trash2 className="h-3 w-3 text-destructive" />
      </Button>
    </div>
  );
}
