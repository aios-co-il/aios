import {
  fieldValueContains,
  fieldValueEquals,
  fieldValueStartsWith,
  sourceBranch,
} from "../field-match.ts";
import {
  childrenWhere,
  type ControlNodeInput,
  type ControlNodeResult,
} from "./control-node.ts";

/** Runs an IF, switch or error-branch step; null for any other step. */
export function branchNode(input: ControlNodeInput): ControlNodeResult | null {
  switch (input.step.step_type) {
    case "condition":
      return conditionNode(input);
    case "switch":
      return switchNode(input);
    case "error_branch":
      return errorBranchNode(input);
    default:
      return null;
  }
}

/** IF: compares one field and cuts the branch that was not taken. */
function conditionNode(input: ControlNodeInput): ControlNodeResult {
  const { stepConfig, stepData } = input;
  const field = stepConfig.condition_field || "";
  const operator = stepConfig.condition_operator || "equals";
  const expected = String(stepConfig.condition_value || "");
  const actual = String(stepData[field] ?? "");
  const result = conditionHolds(field, operator, actual, expected);
  const notTakenHandle = result ? "false" : "true";
  return {
    response: { condition_result: result },
    success: true,
    output: { ...stepData, condition_result: result },
    skipped: childrenWhere(input, (handle) => handle === notTakenHandle),
  };
}

/** Whether `actual` passes the operator; an unknown operator is false. */
function conditionHolds(
  field: string,
  operator: string,
  actual: string,
  expected: string,
): boolean {
  switch (operator) {
    case "equals":
      return fieldValueEquals(field, actual, expected);
    case "not_equals":
      return !fieldValueEquals(field, actual, expected);
    case "contains":
      return fieldValueContains(field, actual, expected);
    case "not_contains":
      return !fieldValueContains(field, actual, expected);
    case "starts_with":
      return fieldValueStartsWith(field, actual, expected);
    case "greater_than":
      return parseFloat(actual) > parseFloat(expected);
    case "less_than":
      return parseFloat(actual) < parseFloat(expected);
    case "is_empty":
      return !actual || actual === "undefined";
    case "is_not_empty":
      return !!actual && actual !== "undefined";
    default:
      return false;
  }
}

/** Switch: picks the branch named by the field (the last one by default). */
function switchNode(input: ControlNodeInput): ControlNodeResult {
  const { stepConfig, stepData } = input;
  const switchField = stepConfig.switch_field || "";
  const actualValue = String(stepData[switchField] ?? "");
  const branches: Array<string> = stepConfig.switch_branches || ["ברירת מחדל"];
  const matchedBranch = branches.includes(actualValue)
    ? actualValue
    : (sourceBranch(switchField, actualValue, branches) ??
      branches[branches.length - 1]);
  return {
    response: { matched_branch: matchedBranch },
    success: true,
    output: { ...stepData, matched_branch: matchedBranch },
    skipped: childrenWhere(
      input,
      (handle) => (handle?.replace("branch_", "") || "") !== matchedBranch,
    ),
  };
}

/** Error branch: follows `error` when the previous step failed, else `success`. */
function errorBranchNode(input: ControlNodeInput): ControlNodeResult {
  const { stepData, stepResults } = input;
  const prevResult = stepResults[stepResults.length - 1];
  const hadError = prevResult && !prevResult.success;
  return {
    response: { had_error: hadError, prev_error: prevResult?.error || null },
    success: true,
    output: { ...stepData, had_error: hadError },
    skipped: childrenWhere(
      input,
      (handle) =>
        (hadError && handle === "success") || (!hadError && handle === "error"),
    ),
  };
}
