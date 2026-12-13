import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { StepSectionProps } from "../panel/stepSectionProps";

/** Chat, message template and parse mode of the Telegram send action. */
export function TelegramSendConfig({
  node,
  handleConfigChange,
}: Pick<StepSectionProps, "node" | "handleConfigChange">) {
  return (
    <>
      {/* Telegram send config */}
      {node.action_type === "send_telegram" && (
        <div className="space-y-3 bg-sky-500/10 border border-sky-500/30 rounded-lg p-3">
          <p className="text-xs font-semibold text-sky-600">
            הגדרת שליחת Telegram
          </p>
          <div className="space-y-2">
            <Label className="text-right block">
              Chat ID (מספר טלגרם של היעד)
            </Label>
            <Input
              value={node.configuration?.telegram_chat_id || ""}
              onChange={(e) =>
                handleConfigChange("telegram_chat_id", e.target.value)
              }
              placeholder="למשל: 123456789 או {{chat_id}}"
              dir="ltr"
              className="font-mono text-xs"
            />
            <p className="text-xs text-muted-foreground text-right">
              ניתן להשתמש ב-{"{{chat_id}}"} כדי לשלוח לאותו צ'אט שהטריגר הגיע
              ממנו
            </p>
          </div>
          <div className="space-y-2">
            <Label className="text-right block">תבנית הודעה</Label>
            <textarea
              value={node.configuration?.message_template || ""}
              onChange={(e) =>
                handleConfigChange("message_template", e.target.value)
              }
              placeholder="שלום {{contact_name}}, ..."
              className="w-full min-h-[80px] rounded-md border border-input bg-background px-3 py-2 text-sm text-right"
              dir="rtl"
            />
            <div className="text-xs text-muted-foreground text-right space-y-1">
              <p className="font-semibold">משתנים זמינים:</p>
              <p>
                שדות ליד: {"{{contact_name}}"}, {"{{phone}}"}, {"{{email}}"},{" "}
                {"{{company_name}}"}, {"{{source}}"}, {"{{status}}"},{" "}
                {"{{lead_id}}"}
              </p>
              <p>
                שדות צ'אט: {"{{sender_name}}"}, {"{{sender_phone}}"},{" "}
                {"{{message_text}}"}, {"{{chat_id}}"}
              </p>
              <p>
                פלטים: {"{{agent_output}}"}, {"{{previous_step_output}}"}
              </p>
              <p className="text-[10px] opacity-70">
                טיפ: ניתן להשתמש בכל שדה שמגיע מהטריגר בפורמט {"{{field_name}}"}
              </p>
            </div>
            <div className="flex flex-wrap gap-1 pt-1">
              {[
                "contact_name",
                "phone",
                "email",
                "company_name",
                "source",
                "status",
                "lead_id",
              ].map((field) => (
                <button
                  key={field}
                  type="button"
                  onClick={() => {
                    const current = node.configuration?.message_template || "";
                    handleConfigChange(
                      "message_template",
                      current + `{{${field}}}`,
                    );
                  }}
                  className="text-xs px-2 py-0.5 rounded bg-sky-500/20 hover:bg-sky-500/30 text-sky-700 dark:text-sky-300 transition-colors"
                >
                  + {field}
                </button>
              ))}
            </div>
          </div>
          <div className="space-y-2">
            <Label className="text-right block">Parse Mode</Label>
            <Select
              value={node.configuration?.telegram_parse_mode || "HTML"}
              onValueChange={(v) =>
                handleConfigChange("telegram_parse_mode", v)
              }
            >
              <SelectTrigger className="text-left" dir="ltr">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="HTML">HTML</SelectItem>
                <SelectItem value="Markdown">Markdown</SelectItem>
                <SelectItem value="MarkdownV2">MarkdownV2</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      )}
    </>
  );
}
