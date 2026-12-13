import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { StepSectionProps } from "../panel/stepSectionProps";

/** Field and branch values of a switch step. */
export function SwitchStepConfig({
  node,
  onUpdate,
  handleConfigChange,
}: Pick<StepSectionProps, "node" | "onUpdate" | "handleConfigChange">) {
  return (
    <>
      {/* ── SWITCH config ── */}
      {node.step_type === "switch" && (
        <div className="space-y-3">
          <div className="space-y-2">
            <Label className="text-right block">שדה למיתוג</Label>
            <Input
              value={node.configuration?.switch_field || ""}
              onChange={(e) =>
                handleConfigChange("switch_field", e.target.value)
              }
              placeholder="למשל: status, source..."
              className="text-right"
            />
          </div>
          <div className="space-y-2">
            <Label className="text-right block">
              ערכי סניף (שורה אחת לכל ערך)
            </Label>
            <Textarea
              value={(
                node.configuration?.switch_branches || ["ברירת מחדל"]
              ).join("\n")}
              onChange={(e) => {
                const branches = e.target.value
                  .split("\n")
                  .map((s) => s.trim())
                  .filter(Boolean);
                handleConfigChange("switch_branches", branches);
                onUpdate(node.id, { switch_branches: branches });
              }}
              placeholder="ערך1&#10;ערך2&#10;ברירת מחדל"
              className="text-right font-mono text-xs"
              rows={4}
            />
            <p className="text-xs text-muted-foreground text-right">
              הערך האחרון ישמש כברירת מחדל (אם אין התאמה)
            </p>
          </div>
        </div>
      )}
    </>
  );
}
