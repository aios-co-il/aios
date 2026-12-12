import type { FlowNodeData } from "../../FlowNode";

/** What every StepConfigPanel section may read: the open step and its change handlers. */
export interface StepSectionProps {
  node: FlowNodeData;
  /** Typed as the child configs take it; the tenant context gives it untyped. */
  tenantId: string;
  availableFields: Array<{ key: string; label: string }>;
  triggerType: string | undefined;
  automationId: string | undefined;
  onUpdate: (nodeId: string, updates: Partial<FlowNodeData>) => void;
  handleConfigChange: (key: string, value: unknown) => void;
  handleBulkConfigChange: (updates: Record<string, unknown>) => void;
}
