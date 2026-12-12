import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { StepSectionProps } from "../panel/stepSectionProps";

/** Telegram bot and Gmail filters of the message triggers. */
export function MessageTriggerFields({
  node,
  handleConfigChange,
}: Pick<StepSectionProps, "node" | "handleConfigChange">) {
  return (
    <>
      {/* ── טלגרם ── */}
      {node.step_type === "trigger" &&
        node.action_type === "telegram_message_received" && (
          <div className="space-y-3 bg-sky-500/10 border border-sky-500/30 rounded-lg p-3">
            <p className="text-xs font-semibold text-sky-600">
              הגדרת Telegram Bot
            </p>
            <div className="space-y-2">
              <Label className="text-right block">Bot Token</Label>
              <Input
                value={node.configuration?.telegram_bot_token || ""}
                onChange={(e) =>
                  handleConfigChange("telegram_bot_token", e.target.value)
                }
                placeholder="123456:ABC-DEF..."
                dir="ltr"
                className="font-mono text-xs"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-right block">סנן הפעלה (אופציונלי)</Label>
              <Input
                value={node.configuration?.telegram_keyword || ""}
                onChange={(e) =>
                  handleConfigChange("telegram_keyword", e.target.value)
                }
                placeholder="למשל: /start"
                className="text-right"
              />
            </div>
          </div>
        )}

      {/* ── אימייל נכנס (Gmail) ── */}
      {node.step_type === "trigger" &&
        node.action_type === "email_received" && (
          <div className="space-y-3 bg-red-500/10 border border-red-500/30 rounded-lg p-3">
            <p className="text-xs font-semibold text-red-600">סינון Gmail</p>
            <div className="space-y-2">
              <Label className="text-right block">
                סנן בשורת הנושא (אופציונלי)
              </Label>
              <Input
                value={node.configuration?.email_subject_filter || ""}
                onChange={(e) =>
                  handleConfigChange("email_subject_filter", e.target.value)
                }
                placeholder="למשל: הזמנה"
                className="text-right"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-right block">סנן בשולח (אופציונלי)</Label>
              <Input
                value={node.configuration?.email_sender_filter || ""}
                onChange={(e) =>
                  handleConfigChange("email_sender_filter", e.target.value)
                }
                placeholder="example@gmail.com"
                dir="ltr"
              />
            </div>
          </div>
        )}
    </>
  );
}
