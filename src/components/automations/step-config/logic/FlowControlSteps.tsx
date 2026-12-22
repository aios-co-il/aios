import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { StepSectionProps } from "../panel/stepSectionProps";

/** Merge, loop, code and error-branch step settings. */
export function FlowControlSteps({
  node,
  availableFields,
  handleConfigChange,
}: Pick<StepSectionProps, "node" | "availableFields" | "handleConfigChange">) {
  return (
    <>
      {/* ── MERGE config ── */}
      {node.step_type === "merge" && (
        <div className="space-y-2">
          <Label className="text-right block">מספר נתיבי קלט</Label>
          <Input
            type="number"
            min={2}
            max={10}
            value={node.configuration?.input_count || 2}
            onChange={(e) =>
              handleConfigChange("input_count", parseInt(e.target.value) || 2)
            }
            className="text-right"
          />
          <p className="text-xs text-muted-foreground text-right">
            הצומת ממתין עד שכל הנתיבים התחברו, אז ממזג את הנתונים.
          </p>
        </div>
      )}

      {/* ── LOOP config ── */}
      {node.step_type === "loop" && (
        <div className="space-y-3">
          <div className="space-y-2">
            <Label className="text-right block">
              שדה לריצה (מערך או רשימה)
            </Label>
            <Input
              value={node.configuration?.loop_field || ""}
              onChange={(e) => handleConfigChange("loop_field", e.target.value)}
              placeholder="למשל: leads, items..."
              className="text-right"
            />
          </div>
          <p className="text-xs text-muted-foreground text-right bg-muted/50 p-2 rounded">
            נתיב איטראציה → מריץ על כל פריט | נתיב סיום → אחרי הלולאה
          </p>
        </div>
      )}

      {/* ── CODE config ── */}
      {node.step_type === "code" && (
        <div className="space-y-3">
          <div className="space-y-2">
            <Label className="text-right block">קוד JavaScript</Label>
            <Textarea
              value={node.configuration?.code || ""}
              onChange={(e) => handleConfigChange("code", e.target.value)}
              placeholder={`// קבל נתונים בתוך $input\n// החזר אובייקט עם שדות חדשים\nconst name = $input.contact_name || 'Unknown';\nreturn { full_greeting: 'Hello ' + name };`}
              className="text-right font-mono text-xs"
              rows={10}
              dir="ltr"
            />
          </div>
          <div className="text-xs text-muted-foreground bg-muted/50 p-2 rounded space-y-1">
            <p className="font-semibold">שדות זמינים ב-$input:</p>
            <p className="font-mono">
              {availableFields
                .slice(0, 4)
                .map((f) => `$input.${f.key}`)
                .join(", ")}
            </p>
            <p>הערך המוחזר מה-return יוזן לצעדים הבאים.</p>
          </div>
        </div>
      )}

      {/* ── ERROR BRANCH config ── */}
      {node.step_type === "error_branch" && (
        <div className="space-y-2 bg-muted/50 p-3 rounded">
          <p className="text-sm text-right">
            צומת זה בודק את הצעד הקודם ומפצל לשני נתיבים:
          </p>
          <ul className="text-xs text-muted-foreground text-right space-y-1 list-disc list-inside">
            <li>נתיב ירוק = הצעד הקודם הצליח</li>
            <li>נתיב אדום = הצעד הקודם נכשל</li>
          </ul>
        </div>
      )}
    </>
  );
}
