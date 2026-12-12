import { delayUnitLabel } from "../delayUnits";
import type { FlowNodeData } from "./types";

interface StepDetailsProps {
  node: FlowNodeData;
  switchBranches: Array<string>;
  mergeInputCount: number;
}

/** Summary line under the title of a switch, delay, loop, code or merge step. */
export function StepDetails({
  node,
  switchBranches,
  mergeInputCount,
}: StepDetailsProps) {
  const config = node.configuration;
  return (
    <>
      {node.step_type === "switch" && (
        <div className="flex flex-wrap gap-1 mt-1">
          {switchBranches.map((b, i) => (
            <span
              key={i}
              className="text-[10px] bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 rounded px-1"
            >
              {b}
            </span>
          ))}
        </div>
      )}
      {node.step_type === "delay" && config?.delay_value && (
        <p className="text-xs text-muted-foreground">
          {config.delay_value} {delayUnitLabel(config.delay_unit)}
        </p>
      )}
      {node.step_type === "loop" && (
        <p className="text-xs text-muted-foreground">
          {config?.loop_field
            ? `על: {{${config.loop_field}}}`
            : "הגדר שדה לולאה"}
        </p>
      )}
      {node.step_type === "code" && (
        <p className="text-xs text-muted-foreground font-mono truncate">
          {config?.code
            ? config.code.substring(0, 40) + "..."
            : "// כתוב קוד JavaScript"}
        </p>
      )}
      {node.step_type === "merge" && (
        <p className="text-xs text-muted-foreground">
          ממזג {mergeInputCount} נתיבים
        </p>
      )}
    </>
  );
}
