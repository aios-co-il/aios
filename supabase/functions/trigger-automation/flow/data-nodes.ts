import type { ControlNodeInput, ControlNodeResult } from "./control-node.ts";
import { childrenWhere } from "./control-node.ts";

/** Runs a merge, loop or code step; null for any other step. */
export function dataNode(input: ControlNodeInput): ControlNodeResult | null {
  switch (input.step.step_type) {
    case "merge":
      return mergeNode(input);
    case "loop":
      return loopNode(input);
    case "code":
      return codeNode(input);
    default:
      return null;
  }
}

/** Merge: lays every node output so far over the step data and the payload. */
function mergeNode(input: ControlNodeInput): ControlNodeResult {
  const mergedData: Record<string, any> = { ...input.stepData };
  Object.values(input.nodeOutputs).forEach((o) => {
    if (o && typeof o === "object") {
      Object.assign(mergedData, o);
    }
  });
  return {
    response: { merged: true },
    success: true,
    output: mergedData,
    skipped: [],
    payloadPatch: mergedData,
  };
}

/** Loop: reads the items (an array or comma list); none cuts the loop body. */
function loopNode(input: ControlNodeInput): ControlNodeResult {
  const { stepConfig, stepData } = input;
  const loopField = stepConfig.loop_field || "";
  const rawItems = stepData[loopField];
  const items: Array<any> = Array.isArray(rawItems)
    ? rawItems
    : typeof rawItems === "string"
      ? rawItems
          .split(",")
          .map((s: string) => s.trim())
          .filter(Boolean)
      : [];
  return {
    response: { loop_items_count: items.length },
    success: true,
    output: { ...stepData, loop_items: items, loop_current_item: items[0] },
    skipped:
      items.length === 0
        ? childrenWhere(input, (handle) => handle === "loop_body")
        : [],
    payloadPatch: { loop_items: items, loop_current_item: items[0] },
  };
}

/**
 * Code: runs the step's own function body on a copy of the step data. Its
 * object result joins the payload and feeds the next step; a throw becomes
 * the step's error.
 */
function codeNode(input: ControlNodeInput): ControlNodeResult {
  const { stepConfig, stepData } = input;
  const codeStr = stepConfig.code || "return {};";
  try {
    const fn = new Function("$input", `"use strict"; ${codeStr}`);
    const result = fn({ ...stepData });
    const response =
      result && typeof result === "object" ? result : { output: result };
    return {
      response,
      success: !response?.error,
      output: { ...stepData, ...response },
      skipped: [],
      payloadPatch: response,
      previousOutput: response,
    };
  } catch (codeErr: any) {
    const response = { error: codeErr.message };
    return {
      response,
      success: !response.error,
      output: { ...stepData, code_error: codeErr.message },
      skipped: [],
    };
  }
}
