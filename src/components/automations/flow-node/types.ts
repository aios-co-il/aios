export interface FlowNodeData {
  id: string;
  step_type:
    | "trigger"
    | "action"
    | "condition"
    | "switch"
    | "delay"
    | "agent"
    | "whatsapp_session"
    | "merge"
    | "loop"
    | "code"
    | "error_branch";
  action_type?: string;
  label?: string;
  configuration: Record<string, any>;
  position_x: number;
  position_y: number;
  sort_order: number;
  parent_step_id?: string | null;
  condition_branch?: string | null;
  switch_branches?: Array<string>;
}

export type RFNodeData = {
  nodeData: FlowNodeData;
  onDelete: (id: string) => void;
  onSelect: (id: string) => void;
  onDisconnect?: (id: string) => void;
};
