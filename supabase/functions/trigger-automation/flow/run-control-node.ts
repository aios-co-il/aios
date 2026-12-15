import { branchNode } from "./branch-nodes.ts";
import type { ControlNodeInput, ControlNodeResult } from "./control-node.ts";
import { dataNode } from "./data-nodes.ts";

/** Runs the step when it is a control node; returns null for any other step. */
export function runControlNode(
  input: ControlNodeInput,
): ControlNodeResult | null {
  return branchNode(input) ?? dataNode(input);
}
