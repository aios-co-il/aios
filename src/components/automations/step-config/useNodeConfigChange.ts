import { useRef } from "react";
import type { FlowNodeData } from "../FlowNode";

type NodeConfig = Record<string, unknown>;

/**
 * Setting changes for the open flow step. Several changes in one event (a
 * button that fills six fields, a radio that also clears a field) build on
 * each other instead of each starting from the configuration of the last
 * render, so none of them is lost.
 */
export function useNodeConfigChange(
  node: FlowNodeData | null,
  onUpdate: (nodeId: string, updates: Partial<FlowNodeData>) => void,
) {
  const pending = useRef<{
    nodeId: string;
    seen: unknown;
    config: NodeConfig;
  } | null>(null);

  function apply(updates: NodeConfig) {
    if (!node) {
      return;
    }
    const last = pending.current;
    const base =
      last && last.nodeId === node.id && last.seen === node.configuration
        ? last.config
        : (node.configuration as NodeConfig | undefined);
    const config = { ...base, ...updates };
    pending.current = { nodeId: node.id, seen: node.configuration, config };
    onUpdate(node.id, { configuration: config });
  }

  return {
    handleConfigChange: (key: string, value: unknown) =>
      apply({ [key]: value }),
    handleBulkConfigChange: (updates: NodeConfig) => apply(updates),
  };
}
