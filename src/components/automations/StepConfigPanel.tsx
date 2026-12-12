import { copyToClipboard } from "@/lib/copyToClipboard";
import { useState } from "react";
import { TriggerTestPanel } from "./TriggerTestPanel";
import { TestTube } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  SelectGroup,
  SelectLabel,
  SelectSeparator,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Copy } from "lucide-react";
import { NodeIconDisplay } from "./nodeIcons";
import { FlowNodeData } from "./FlowNode";
import { useCurrentTenant } from "@/hooks/useCurrentTenant";
import { DelayStepConfig } from "./DelayStepConfig";
import { EmailActionConfig } from "./EmailActionConfig";
import SendSignatureActionConfig from "./SendSignatureActionConfig";
import MailingActionConfig from "./MailingActionConfig";
import { isMailingAction } from "./mailingActions";
import LeadActionConfig from "./LeadActionConfig";
import { isLeadAction } from "./leadActions";
import StatusFilterTriggerConfig from "./StatusFilterTriggerConfig";
import { StatusStageSelect } from "./status-stage/StatusStageSelect";
import { StatusTriggersOption } from "./StatusTriggersOption";
import { decodeStatusSelection } from "../../../supabase/functions/_shared/automation-status/selection.ts";
import { encodeStoredActionStatus } from "../../../supabase/functions/_shared/automation-status/stored.ts";
import { triggerScope } from "../../../supabase/functions/_shared/automation-status/triggers.ts";
import {
  ACTION_OPTIONS,
  TRIGGER_CATEGORIES,
  TRIGGER_OPTIONS,
} from "./stepConfigOptions";
import { getAvailableFields } from "./availableFields";
import { useNodeConfigChange } from "./step-config/useNodeConfigChange";
import { CreateTaskActionConfig } from "./step-config/create-task/CreateTaskActionConfig";
import { ManyChatWhatsAppActionConfig } from "./step-config/manychat/ManyChatWhatsAppActionConfig";
import { MetaWhatsAppActionConfig } from "./step-config/meta-whatsapp/MetaWhatsAppActionConfig";
import { GreenAPIActionConfig } from "./step-config/green-api/GreenAPIActionConfig";
import { AgentStepConfig } from "./step-config/agent-step/AgentStepConfig";
import { WhatsAppTriggerConfig } from "./step-config/whatsapp-trigger/WhatsAppTriggerConfig";
import { LeadSourceConfig } from "./step-config/lead-source/LeadSourceConfig";
import { CarmenSessionConfig } from "./step-config/carmen-session/CarmenSessionConfig";

interface StepConfigPanelProps {
  node: FlowNodeData | null;
  open: boolean;
  onClose: () => void;
  onUpdate: (nodeId: string, updates: Partial<FlowNodeData>) => void;
  allNodes?: Array<FlowNodeData>;
  automationId?: string;
  automationName?: string;
}

export function StepConfigPanel({
  node,
  open,
  onClose,
  onUpdate,
  allNodes = [],
  automationId,
  automationName,
}: StepConfigPanelProps) {
  const { tenant } = useCurrentTenant();
  const tenantId = tenant?.id;
  const [showTriggerTest, setShowTriggerTest] = useState(false);
  const { data: webhookClients = [] } = useQuery({
    queryKey: ["clients-for-flow-only-webhook", tenantId],
    enabled: Boolean(tenantId && node?.action_type === "inbound_webhook_lead"),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("clients")
        .select("id,name,contact_name,phone")
        .eq("tenant_id", tenantId!)
        .order("name");
      if (error) {
        throw error;
      }
      return data ?? [];
    },
  });

  const { handleConfigChange, handleBulkConfigChange } = useNodeConfigChange(
    node,
    onUpdate,
  );

  if (!node) {
    return null;
  }

  // Detect trigger type from flow
  const triggerNode = allNodes.find((n) => n.step_type === "trigger");
  const triggerType = triggerNode?.action_type;
  const triggerConfig = triggerNode?.configuration;
  const availableFields = getAvailableFields(triggerType, triggerConfig);

  const isLeadCreatedTrigger =
    node.step_type === "trigger" && node.action_type === "lead_created";
  const leadSource = node.configuration?.lead_source || "any";

  const handleActionTypeChange = (value: string) => {
    onUpdate(node.id, {
      action_type: value,
      configuration: {},
    });
  };

  const handleLabelChange = (value: string) => {
    onUpdate(node.id, { label: value });
  };

  const options =
    node.step_type === "trigger" ? TRIGGER_OPTIONS : ACTION_OPTIONS;

  return (
    <>
      <Sheet open={open} onOpenChange={(v) => !v && onClose()}>
        <SheetContent
          side="left"
          className="w-[360px] sm:w-[400px] overflow-y-auto"
        >
          <SheetHeader>
            <div className="flex items-center gap-3" dir="rtl">
              <div className="w-9 h-9 rounded-xl bg-muted flex items-center justify-center shrink-0 border">
                <NodeIconDisplay
                  stepType={node.step_type}
                  actionType={node.action_type}
                  size={20}
                />
              </div>
              <SheetTitle className="text-right text-base">
                {node.step_type === "trigger"
                  ? "הגדרת טריגר"
                  : node.step_type === "action"
                    ? "הגדרת פעולה"
                    : node.step_type === "condition"
                      ? "הגדרת תנאי (IF)"
                      : node.step_type === "switch"
                        ? "הגדרת מיתוג (Switch)"
                        : node.step_type === "merge"
                          ? "הגדרת מיזוג (Merge)"
                          : node.step_type === "loop"
                            ? "הגדרת לולאה (Loop)"
                            : node.step_type === "code"
                              ? "הגדרת קוד (Code)"
                              : node.step_type === "error_branch"
                                ? "הגדרת טיפול בשגיאה"
                                : node.step_type === "agent"
                                  ? "הגדרת סוכן AI"
                                  : "הגדרת השהייה"}
              </SheetTitle>
            </div>
          </SheetHeader>

          <div className="space-y-4 mt-6">
            {/* Label */}
            <div className="space-y-2">
              <Label className="text-right block">שם הצעד</Label>
              <Input
                value={node.label || ""}
                onChange={(e) => handleLabelChange(e.target.value)}
                placeholder="שם מותאם אישית (אופציונלי)"
                className="text-right"
              />
            </div>

            {/* Action type selector */}
            {(node.step_type === "trigger" || node.step_type === "action") && (
              <div className="space-y-2">
                <Label className="text-right block">
                  {node.step_type === "trigger" ? "סוג טריגר" : "סוג פעולה"}
                </Label>
                {node.step_type === "trigger" ? (
                  <Select
                    value={node.action_type || ""}
                    onValueChange={handleActionTypeChange}
                  >
                    <SelectTrigger className="text-right">
                      <SelectValue placeholder="בחר טריגר..." />
                    </SelectTrigger>
                    <SelectContent className="max-h-[400px]">
                      {TRIGGER_CATEGORIES.map((cat) => (
                        <SelectGroup key={cat.label}>
                          <SelectLabel className="text-right text-xs font-bold text-muted-foreground py-1">
                            {cat.label}
                          </SelectLabel>
                          {cat.options.map((opt) => (
                            <SelectItem
                              key={opt.value}
                              value={opt.value}
                              className="text-right"
                            >
                              {opt.label}
                            </SelectItem>
                          ))}
                          <SelectSeparator />
                        </SelectGroup>
                      ))}
                    </SelectContent>
                  </Select>
                ) : (
                  <Select
                    value={node.action_type || ""}
                    onValueChange={handleActionTypeChange}
                  >
                    <SelectTrigger className="text-right">
                      <SelectValue placeholder="בחר פעולה..." />
                    </SelectTrigger>
                    <SelectContent>
                      {ACTION_OPTIONS.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>
                          {opt.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </div>
            )}

            {/* Lead source sub-config when lead_created trigger */}
            {isLeadCreatedTrigger && (
              <LeadSourceConfig
                tenantId={tenantId}
                leadSource={leadSource}
                configuration={node.configuration}
                onConfigChange={handleConfigChange}
                onBulkConfigChange={handleBulkConfigChange}
              />
            )}

            {/* WhatsApp message received trigger config */}
            {node.step_type === "trigger" &&
              node.action_type === "whatsapp_message_received" && (
                <WhatsAppTriggerConfig
                  tenantId={tenantId}
                  configuration={node.configuration}
                  onConfigChange={handleConfigChange}
                />
              )}

            {/* Carmen WhatsApp Session trigger config */}
            {node.step_type === "trigger" &&
              node.action_type === "carmen_whatsapp_session" && (
                <CarmenSessionConfig
                  tenantId={tenantId}
                  configuration={node.configuration}
                  onConfigChange={handleConfigChange}
                />
              )}

            {node.step_type === "trigger" && triggerScope(node.action_type) && (
              <StatusFilterTriggerConfig
                triggerType={node.action_type || ""}
                tenantId={tenantId}
                configuration={node.configuration}
                onConfigChange={handleConfigChange}
                onBulkConfigChange={handleBulkConfigChange}
              />
            )}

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
                    <Label className="text-right block">
                      סנן הפעלה (אופציונלי)
                    </Label>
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
                  <p className="text-xs font-semibold text-red-600">
                    סינון Gmail
                  </p>
                  <div className="space-y-2">
                    <Label className="text-right block">
                      סנן בשורת הנושא (אופציונלי)
                    </Label>
                    <Input
                      value={node.configuration?.email_subject_filter || ""}
                      onChange={(e) =>
                        handleConfigChange(
                          "email_subject_filter",
                          e.target.value,
                        )
                      }
                      placeholder="למשל: הזמנה"
                      className="text-right"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-right block">
                      סנן בשולח (אופציונלי)
                    </Label>
                    <Input
                      value={node.configuration?.email_sender_filter || ""}
                      onChange={(e) =>
                        handleConfigChange(
                          "email_sender_filter",
                          e.target.value,
                        )
                      }
                      placeholder="example@gmail.com"
                      dir="ltr"
                    />
                  </div>
                </div>
              )}

            {/* ── Google Sheets ── */}
            {node.step_type === "trigger" &&
              (node.action_type === "google_sheet_new_row" ||
                node.action_type === "google_sheet_row_updated") && (
                <div className="space-y-3 bg-green-500/10 border border-green-500/30 rounded-lg p-3">
                  <p className="text-xs font-semibold text-green-600">
                    הגדרת Google Sheets
                  </p>
                  <div className="space-y-2">
                    <Label className="text-right block">Spreadsheet ID</Label>
                    <Input
                      value={node.configuration?.sheet_id || ""}
                      onChange={(e) =>
                        handleConfigChange("sheet_id", e.target.value)
                      }
                      placeholder="1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgVE2upms"
                      dir="ltr"
                      className="font-mono text-xs"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-right block">
                      שם הגיליון (Sheet Name)
                    </Label>
                    <Input
                      value={node.configuration?.sheet_name || ""}
                      onChange={(e) =>
                        handleConfigChange("sheet_name", e.target.value)
                      }
                      placeholder="Sheet1"
                      dir="ltr"
                    />
                  </div>
                </div>
              )}

            {/* ── Google Calendar ── */}
            {node.step_type === "trigger" &&
              node.action_type === "google_calendar_event_created" && (
                <div className="space-y-3 bg-blue-500/10 border border-blue-500/30 rounded-lg p-3">
                  <p className="text-xs font-semibold text-blue-600">
                    הגדרת Google Calendar
                  </p>
                  <div className="space-y-2">
                    <Label className="text-right block">
                      סנן בכותרת האירוע (אופציונלי)
                    </Label>
                    <Input
                      value={node.configuration?.calendar_title_filter || ""}
                      onChange={(e) =>
                        handleConfigChange(
                          "calendar_title_filter",
                          e.target.value,
                        )
                      }
                      placeholder="למשל: פגישה"
                      className="text-right"
                    />
                  </div>
                </div>
              )}

            {/* ── לוח זמנים – יומי ── */}
            {node.step_type === "trigger" &&
              node.action_type === "scheduled_daily" && (
                <div className="space-y-3 bg-amber-500/10 border border-amber-500/30 rounded-lg p-3">
                  <p className="text-xs font-semibold text-amber-600">
                    הגדרת טריגר יומי
                  </p>
                  <div className="space-y-2">
                    <Label className="text-right block">שעת הפעלה</Label>
                    <Input
                      type="time"
                      value={node.configuration?.schedule_time || "08:00"}
                      onChange={(e) =>
                        handleConfigChange("schedule_time", e.target.value)
                      }
                      dir="ltr"
                    />
                  </div>
                </div>
              )}

            {/* ── לוח זמנים – שבועי ── */}
            {node.step_type === "trigger" &&
              node.action_type === "scheduled_weekly" && (
                <div className="space-y-3 bg-amber-500/10 border border-amber-500/30 rounded-lg p-3">
                  <p className="text-xs font-semibold text-amber-600">
                    הגדרת טריגר שבועי
                  </p>
                  <div className="space-y-2">
                    <Label className="text-right block">יום בשבוע</Label>
                    <Select
                      value={node.configuration?.schedule_day || "1"}
                      onValueChange={(v) =>
                        handleConfigChange("schedule_day", v)
                      }
                    >
                      <SelectTrigger className="text-right">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="0">אחד</SelectItem>
                        <SelectItem value="1">שני</SelectItem>
                        <SelectItem value="2">שלישי</SelectItem>
                        <SelectItem value="3">רביעי</SelectItem>
                        <SelectItem value="4">חמישי</SelectItem>
                        <SelectItem value="5">שישי</SelectItem>
                        <SelectItem value="6">שבת</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label className="text-right block">שעת הפעלה</Label>
                    <Input
                      type="time"
                      value={node.configuration?.schedule_time || "08:00"}
                      onChange={(e) =>
                        handleConfigChange("schedule_time", e.target.value)
                      }
                      dir="ltr"
                    />
                  </div>
                </div>
              )}

            {/* ── לוח זמנים – חודשי ── */}
            {node.step_type === "trigger" &&
              node.action_type === "scheduled_monthly" && (
                <div className="space-y-3 bg-amber-500/10 border border-amber-500/30 rounded-lg p-3">
                  <p className="text-xs font-semibold text-amber-600">
                    הגדרת טריגר חודשי
                  </p>
                  <div className="space-y-2">
                    <Label className="text-right block">יום בחודש (1-28)</Label>
                    <Input
                      type="number"
                      min={1}
                      max={28}
                      value={node.configuration?.schedule_day_of_month || 1}
                      onChange={(e) =>
                        handleConfigChange(
                          "schedule_day_of_month",
                          parseInt(e.target.value) || 1,
                        )
                      }
                      className="text-right"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-right block">שעת הפעלה</Label>
                    <Input
                      type="time"
                      value={node.configuration?.schedule_time || "08:00"}
                      onChange={(e) =>
                        handleConfigChange("schedule_time", e.target.value)
                      }
                      dir="ltr"
                    />
                  </div>
                </div>
              )}

            {/* ── ליד לא פעיל ── */}
            {node.step_type === "trigger" &&
              node.action_type === "lead_inactive_days" && (
                <div className="space-y-3 bg-orange-500/10 border border-orange-500/30 rounded-lg p-3">
                  <p className="text-xs font-semibold text-orange-600">
                    הגדרת ליד לא פעיל
                  </p>
                  <div className="space-y-2">
                    <Label className="text-right block">
                      מספר ימים ללא פעילות
                    </Label>
                    <Input
                      type="number"
                      min={1}
                      value={node.configuration?.inactive_days || 7}
                      onChange={(e) =>
                        handleConfigChange(
                          "inactive_days",
                          parseInt(e.target.value) || 7,
                        )
                      }
                      className="text-right"
                    />
                  </div>
                  <p className="text-xs text-muted-foreground text-right">
                    יופעל בדיקה יומית אוטומטית.
                  </p>
                </div>
              )}

            {/* ── Webhook נכנס (per-automation, no CRM side effects) ── */}
            {node.step_type === "trigger" &&
              node.action_type === "inbound_webhook_task" && (
                <div className="space-y-4 rounded-lg border border-sky-500/30 bg-sky-500/10 p-3">
                  <div>
                    <p className="text-right text-xs font-semibold text-sky-700">
                      Webhook ייעודי לאוטומציה זו
                    </p>
                    <p className="text-right text-xs text-muted-foreground">
                      כל שדות ה-JSON יהיו זמינים בצעדים הבאים. לא נוצר ליד,
                      משימה או רשומה אחרת ב-CRM.
                    </p>
                  </div>

                  {!node.configuration?.webhook_secret ? (
                    <Button
                      type="button"
                      variant="outline"
                      className="w-full"
                      onClick={() => {
                        const bytes = crypto.getRandomValues(
                          new Uint8Array(24),
                        );
                        const secret = Array.from(bytes)
                          .map((byte) => byte.toString(16).padStart(2, "0"))
                          .join("");
                        handleConfigChange("webhook_secret", secret);
                      }}
                    >
                      יצירת כתובת Webhook מאובטחת
                    </Button>
                  ) : (
                    <div className="space-y-2">
                      <Label className="block text-right">Webhook URL</Label>
                      <div className="flex gap-2">
                        <Input
                          readOnly
                          dir="ltr"
                          className="font-mono text-[10px]"
                          value={`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/automation-flow-webhook?automation_id=${automationId || ""}`}
                        />
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          onClick={async () => {
                            const webhookUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/automation-flow-webhook?automation_id=${automationId || ""}`;
                            await copyToClipboard(
                              webhookUrl,
                              "הועתק",
                              "כתובת ה-Webhook הועתקה",
                            );
                          }}
                        >
                          <Copy className="h-4 w-4" />
                        </Button>
                      </div>
                      <Label className="block text-right">
                        Header: x-webhook-secret
                      </Label>
                      <div className="flex gap-2">
                        <Input
                          readOnly
                          dir="ltr"
                          type="password"
                          className="font-mono text-[10px]"
                          value={node.configuration.webhook_secret}
                        />
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          onClick={async () => {
                            await copyToClipboard(
                              node.configuration.webhook_secret,
                              "הועתק",
                              "סוד ה-Webhook הועתק",
                            );
                          }}
                        >
                          <Copy className="h-4 w-4" />
                        </Button>
                      </div>
                      <p className="text-right text-[11px] text-muted-foreground">
                        שלח POST עם JSON חופשי. הסוד חייב להגיע ב-header
                        `x-webhook-secret`, לא ב-URL. כל מפתח ב-JSON זמין כ-
                        {"{{field_name}}"} בצעדים הבאים.
                      </p>
                      <details className="rounded-md border bg-background/70 p-2">
                        <summary className="cursor-pointer text-right text-xs font-medium">
                          הצג JSON לדוגמה
                        </summary>
                        <pre
                          dir="ltr"
                          className="mt-2 overflow-x-auto text-left text-[10px]"
                        >
                          {`{
  "external_id": "evt-123",
  "title": "כותרת לדוגמה",
  "notes": "תיאור חופשי",
  "contact_name": "ישראל ישראלי",
  "phone": "0501234567",
  "email": "user@example.com",
  "custom_field": "כל שדה נוסף עובר לפלוו"
}`}
                        </pre>
                      </details>
                    </div>
                  )}
                </div>
              )}

            {/* ── Flow-only lead webhook (never creates a CRM lead) ── */}
            {node.step_type === "trigger" &&
              node.action_type === "inbound_webhook_lead" && (
                <div className="space-y-4 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3">
                  <div>
                    <p className="text-right text-xs font-semibold text-emerald-700">
                      Webhook ליד ישיר לאוטומציה
                    </p>
                    <p className="text-right text-xs text-muted-foreground">
                      כל שדות ה-JSON זמינים בצעדים הבאים. האירוע לא יוצר ליד
                      ב-CRM.
                    </p>
                  </div>

                  <div className="space-y-2">
                    <Label className="block text-right">
                      הלקוח שיקבל את הלידים
                    </Label>
                    <Select
                      value={node.configuration?.client_id || "none"}
                      onValueChange={(value) =>
                        handleConfigChange(
                          "client_id",
                          value === "none" ? null : value,
                        )
                      }
                    >
                      <SelectTrigger className="text-right">
                        <SelectValue placeholder="בחר לקוח" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">ללא ניתוב ללקוח</SelectItem>
                        {webhookClients.map((client) => (
                          <SelectItem key={client.id} value={client.id}>
                            {client.name || client.contact_name || client.id}
                            {client.phone ? ` — ${client.phone}` : ""}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {!node.configuration?.webhook_secret ? (
                    <Button
                      type="button"
                      variant="outline"
                      className="w-full"
                      onClick={() => {
                        const bytes = crypto.getRandomValues(
                          new Uint8Array(24),
                        );
                        const secret = Array.from(bytes)
                          .map((byte) => byte.toString(16).padStart(2, "0"))
                          .join("");
                        handleConfigChange("webhook_secret", secret);
                      }}
                    >
                      יצירת כתובת Webhook מאובטחת
                    </Button>
                  ) : (
                    <div className="space-y-2">
                      <Label className="block text-right">Webhook URL</Label>
                      <div className="flex gap-2">
                        <Input
                          readOnly
                          dir="ltr"
                          className="font-mono text-[10px]"
                          value={`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/automation-lead-webhook?automation_id=${automationId || ""}`}
                        />
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          onClick={async () => {
                            const webhookUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/automation-lead-webhook?automation_id=${automationId || ""}`;
                            await copyToClipboard(
                              webhookUrl,
                              "הועתק",
                              "כתובת ה-Webhook הועתקה",
                            );
                          }}
                        >
                          <Copy className="h-4 w-4" />
                        </Button>
                      </div>
                      <Label className="block text-right">
                        Header: x-webhook-secret
                      </Label>
                      <div className="flex gap-2">
                        <Input
                          readOnly
                          dir="ltr"
                          type="password"
                          className="font-mono text-[10px]"
                          value={node.configuration.webhook_secret}
                        />
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          onClick={async () => {
                            await copyToClipboard(
                              node.configuration.webhook_secret,
                              "הועתק",
                              "סוד ה-Webhook הועתק",
                            );
                          }}
                        >
                          <Copy className="h-4 w-4" />
                        </Button>
                      </div>
                      <p className="text-right text-[11px] text-muted-foreground">
                        אפשר לשלוח `form_data`, `answers`,
                        `questions_and_answers`, או כל JSON שטוח. יש לשלוח את
                        הסוד ב-header ולא ב-URL. היעד באקשן WhatsApp צריך להיות
                        `client_phone`. אם לא נבחר לקוח קבוע, אפשר לשלוח
                        `client_id` ב-payload כדי לנתב 100 לקוחות דרך אותה
                        אוטומציה.
                      </p>
                      <details className="rounded-md border bg-background/70 p-2">
                        <summary className="cursor-pointer text-right text-xs font-medium">
                          הצג JSON לדוגמה
                        </summary>
                        <p className="mt-2 text-right text-[11px] text-muted-foreground">
                          תיקון Flow ב-ManyChat (שדות ישנים על איש קשר קיים):{" "}
                          <a
                            href={`https://github.com/${import.meta.env.VITE_GITHUB_REPO}/blob/main/docs/manychat-flow-remap-guide.md`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="underline"
                          >
                            מדריך צעד-אחר-צעד
                          </a>
                        </p>
                        <pre
                          dir="ltr"
                          className="mt-2 overflow-x-auto text-left text-[10px]"
                        >
                          {`{
  "external_id": "UNIQUE-LEAD-ID",
  "client_name": "שם הלקוח",
  "client_phone": "0500000000",
  "lead_name": "שם הליד",
  "lead_phone": "0501111111",
  "lead_email": "lead@example.com",
  "details": "פרטים נוספים",
  "questions_and_answers": {
    "מה התקציב?": "5,000 ש״ח"
  }
}`}
                        </pre>
                      </details>
                    </div>
                  )}
                </div>
              )}

            {/* ── Stripe ── */}
            {node.step_type === "trigger" &&
              node.action_type === "stripe_payment" && (
                <div className="space-y-3 bg-violet-500/10 border border-violet-500/30 rounded-lg p-3">
                  <p className="text-xs font-semibold text-violet-600">
                    הגדרת Stripe Webhook
                  </p>
                  <div className="space-y-2">
                    <Label className="text-right block">סוג אירוע</Label>
                    <Select
                      value={
                        node.configuration?.stripe_event ||
                        "payment_intent.succeeded"
                      }
                      onValueChange={(v) =>
                        handleConfigChange("stripe_event", v)
                      }
                    >
                      <SelectTrigger className="text-right">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="payment_intent.succeeded">
                          תשלום הצליח
                        </SelectItem>
                        <SelectItem value="payment_intent.payment_failed">
                          תשלום נכשל
                        </SelectItem>
                        <SelectItem value="customer.subscription.created">
                          מנוי נוצר
                        </SelectItem>
                        <SelectItem value="customer.subscription.deleted">
                          מנוי בוטל
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              )}

            {/* Delay config */}
            {node.step_type === "delay" && (
              <DelayStepConfig
                configuration={node.configuration}
                onChange={handleConfigChange}
              />
            )}

            {/* ── CONDITION (IF) config ── */}
            {node.step_type === "condition" && (
              <div className="space-y-3">
                <div className="space-y-2">
                  <Label className="text-right block">שדה לבדיקה</Label>
                  <Select
                    value={node.configuration?.condition_field || ""}
                    onValueChange={(v) =>
                      handleConfigChange("condition_field", v)
                    }
                  >
                    <SelectTrigger className="text-right">
                      <SelectValue placeholder="בחר שדה..." />
                    </SelectTrigger>
                    <SelectContent>
                      {availableFields.map((f) => (
                        <SelectItem key={f.key} value={f.key}>
                          {f.label}
                        </SelectItem>
                      ))}
                      <SelectItem value="status">סטאטוס</SelectItem>
                      <SelectItem value="source">מקור</SelectItem>
                      <SelectItem value="message_text">טקסט הודעה</SelectItem>
                      <SelectItem value="previous_step_output">
                        פלט צעד קודם
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label className="text-right block">אופרטור</Label>
                  <Select
                    value={node.configuration?.condition_operator || "equals"}
                    onValueChange={(v) =>
                      handleConfigChange("condition_operator", v)
                    }
                  >
                    <SelectTrigger className="text-right">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="equals">שווה ל</SelectItem>
                      <SelectItem value="not_equals">לא שווה ל</SelectItem>
                      <SelectItem value="contains">מכיל</SelectItem>
                      <SelectItem value="not_contains">לא מכיל</SelectItem>
                      <SelectItem value="starts_with">מתחיל ב</SelectItem>
                      <SelectItem value="greater_than">גדול מ</SelectItem>
                      <SelectItem value="less_than">קטן מ</SelectItem>
                      <SelectItem value="is_empty">ריק</SelectItem>
                      <SelectItem value="is_not_empty">לא ריק</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                {!["is_empty", "is_not_empty"].includes(
                  node.configuration?.condition_operator || "",
                ) && (
                  <div className="space-y-2">
                    <Label className="text-right block">ערך לבדיקה</Label>
                    <Input
                      value={node.configuration?.condition_value || ""}
                      onChange={(e) =>
                        handleConfigChange("condition_value", e.target.value)
                      }
                      placeholder="הזן ערך..."
                      className="text-right"
                    />
                  </div>
                )}
                <p className="text-xs text-muted-foreground text-right bg-muted/50 p-2 rounded">
                  כן → נתיב ירוק &nbsp;|&nbsp; לא → נתיב אדום
                </p>
              </div>
            )}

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
                    handleConfigChange(
                      "input_count",
                      parseInt(e.target.value) || 2,
                    )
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
                    onChange={(e) =>
                      handleConfigChange("loop_field", e.target.value)
                    }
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

            {/* Agent config */}
            {node.step_type === "agent" && (
              <AgentStepConfig
                tenantId={tenantId}
                configuration={node.configuration}
                onConfigChange={handleConfigChange}
                availableFields={availableFields}
              />
            )}

            {/* Email action config */}
            {node.action_type === "email" && (
              <EmailActionConfig
                tenantId={tenantId}
                configuration={node.configuration}
                availableFields={availableFields}
                triggerType={triggerType}
                automationId={automationId}
                onConfigChange={handleConfigChange}
              />
            )}

            {/* Webhook URL for webhook action */}
            {node.action_type === "webhook" && (
              <div className="space-y-2">
                <Label className="text-right block">כתובת URL</Label>
                <Input
                  value={node.configuration?.url || ""}
                  onChange={(e) => handleConfigChange("url", e.target.value)}
                  placeholder="https://..."
                  dir="ltr"
                />
              </div>
            )}

            {/* ManyChat WhatsApp (tag → Flow) */}
            {node.action_type === "send_whatsapp" && (
              <ManyChatWhatsAppActionConfig
                tenantId={tenantId}
                configuration={node.configuration}
                availableFields={availableFields}
                onConfigChange={handleConfigChange}
              />
            )}

            {/* Green API WhatsApp config with connection selector + field mapping */}
            {(node.action_type === "send_greenapi_message" ||
              node.action_type === "send_manus_message") && (
              <GreenAPIActionConfig
                tenantId={tenantId}
                configuration={node.configuration}
                availableFields={availableFields}
                onConfigChange={handleConfigChange}
                providerFilter={
                  node.action_type === "send_manus_message"
                    ? "manus_wa"
                    : undefined
                }
              />
            )}

            {node.action_type === "send_meta_whatsapp_message" && (
              <MetaWhatsAppActionConfig
                tenantId={tenantId}
                configuration={node.configuration}
                availableFields={availableFields}
                onConfigChange={handleConfigChange}
              />
            )}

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
                    ניתן להשתמש ב-{"{{chat_id}}"} כדי לשלוח לאותו צ'אט שהטריגר
                    הגיע ממנו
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
                      שדות ליד: {"{{contact_name}}"}, {"{{phone}}"},{" "}
                      {"{{email}}"}, {"{{company_name}}"}, {"{{source}}"},{" "}
                      {"{{status}}"}, {"{{lead_id}}"}
                    </p>
                    <p>
                      שדות צ'אט: {"{{sender_name}}"}, {"{{sender_phone}}"},{" "}
                      {"{{message_text}}"}, {"{{chat_id}}"}
                    </p>
                    <p>
                      פלטים: {"{{agent_output}}"}, {"{{previous_step_output}}"}
                    </p>
                    <p className="text-[10px] opacity-70">
                      טיפ: ניתן להשתמש בכל שדה שמגיע מהטריגר בפורמט{" "}
                      {"{{field_name}}"}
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
                          const current =
                            node.configuration?.message_template || "";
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

            {node.action_type === "create_task" && (
              <CreateTaskActionConfig
                tenantId={tenantId}
                configuration={node.configuration}
                availableFields={availableFields}
                onConfigChange={handleConfigChange}
              />
            )}

            {node.action_type === "send_signature" && (
              <SendSignatureActionConfig
                tenantId={tenantId}
                configuration={node.configuration}
                onConfigChange={handleConfigChange}
              />
            )}

            {isLeadAction(node.action_type) && (
              <LeadActionConfig
                tenantId={tenantId}
                actionType={node.action_type}
                configuration={node.configuration}
                onConfigChange={handleConfigChange}
              />
            )}

            {isMailingAction(node.action_type) && (
              <MailingActionConfig
                tenantId={tenantId}
                actionType={node.action_type!}
                configuration={node.configuration}
                onConfigChange={handleConfigChange}
              />
            )}

            {/* Manus Task config */}
            {node.action_type === "run_manus_task" && (
              <div className="space-y-4" dir="rtl">
                <div className="rounded-lg border border-blue-200 bg-blue-50/50 p-3 text-right">
                  <p className="text-xs text-blue-700 font-medium">
                    🤖 Manus יצור משימה חדשה ברקע ויחזיר task_id. התוצאה תישמר
                    ב-manus_tasks.
                  </p>
                </div>
                <div className="space-y-2">
                  <Label className="text-right block">פרומפט למשימה *</Label>
                  <Textarea
                    value={node.configuration?.prompt_template || ""}
                    onChange={(e) =>
                      handleConfigChange("prompt_template", e.target.value)
                    }
                    placeholder="תאר את המשימה... ניתן להשתמש ב-{{contact_name}}, {{company_name}} וכו'"
                    className="text-right min-h-[100px]"
                    rows={4}
                  />
                </div>
                <div className="space-y-2">
                  <Label className="text-right block">פרופיל סוכן</Label>
                  <Select
                    value={node.configuration?.agent_profile || "manus-1.6"}
                    onValueChange={(v) =>
                      handleConfigChange("agent_profile", v)
                    }
                  >
                    <SelectTrigger className="text-right">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="manus-1.6">
                        Manus 1.6 (סטנדרט)
                      </SelectItem>
                      <SelectItem value="manus-lite">
                        Manus Lite (מהיר)
                      </SelectItem>
                      <SelectItem value="manus-max">
                        Manus Max (עוצמתי)
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex items-center gap-2 justify-end">
                  <Checkbox
                    id="include_context"
                    checked={node.configuration?.include_context ?? false}
                    onCheckedChange={(v) =>
                      handleConfigChange("include_context", !!v)
                    }
                  />
                  <Label
                    htmlFor="include_context"
                    className="text-sm cursor-pointer"
                  >
                    צרף נתוני הטריגר לפרומפט
                  </Label>
                </div>
              </div>
            )}

            {/* Manus Direct Message config */}
            {node.action_type === "send_manus_direct" && (
              <div className="space-y-4" dir="rtl">
                <div className="rounded-lg border border-purple-200 bg-purple-50/50 p-3 text-right">
                  <p className="text-xs text-purple-700 font-medium">
                    💬 שליחת הודעה ישירה ל-Manus agent-default. אם לא מוגדר
                    task_id ישתמש ב-agent-default-main_task.
                  </p>
                </div>
                <div className="space-y-2">
                  <Label className="text-right block">הודעה *</Label>
                  <Textarea
                    value={node.configuration?.message_template || ""}
                    onChange={(e) =>
                      handleConfigChange("message_template", e.target.value)
                    }
                    placeholder="תוכן ההודעה... ניתן להשתמש ב-{{contact_name}}, {{company_name}} וכו'"
                    className="text-right min-h-[80px]"
                    rows={3}
                  />
                </div>
                <div className="space-y-2">
                  <Label className="text-right block">
                    Task ID (אופציונלי)
                  </Label>
                  <Input
                    value={node.configuration?.task_id || ""}
                    onChange={(e) =>
                      handleConfigChange("task_id", e.target.value)
                    }
                    placeholder="agent-default-main_task (ברירת מחדל)"
                    className="text-right font-mono text-sm"
                    dir="ltr"
                  />
                </div>
              </div>
            )}

            {/* Status update config */}
            {node.action_type === "update_status" && (
              <>
                <div className="space-y-2">
                  <Label className="text-right block">סוג ישות</Label>
                  <Select
                    value={node.configuration?.entity || ""}
                    onValueChange={(v) => handleConfigChange("entity", v)}
                  >
                    <SelectTrigger className="text-right">
                      <SelectValue placeholder="בחר..." />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="lead">ליד</SelectItem>
                      <SelectItem value="task">משימה</SelectItem>
                      <SelectItem value="client">לקוח</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label className="text-right block">סטטוס או שלב חדש</Label>
                  <StatusStageSelect
                    tenantId={tenantId}
                    scope={
                      node.configuration?.entity === "task"
                        ? "task"
                        : node.configuration?.entity === "client"
                          ? "client"
                          : "lead"
                    }
                    value={encodeStoredActionStatus(node.configuration)}
                    placeholder="בחר סטטוס או שלב במשפך"
                    onChange={(encoded) => {
                      const { kind, value } = decodeStatusSelection(encoded);
                      handleBulkConfigChange({
                        status: value,
                        status_field:
                          kind === "pipeline_stage" ||
                          kind === "response_status"
                            ? kind
                            : null,
                      });
                    }}
                  />
                  <p className="text-xs text-muted-foreground text-right">
                    סטטוס תגובה מעדכן את סטטוס הליד. שלב במשפך מעביר את הליד
                    לעמודה בלוח. לשליחת הסכם בחרו «שלח הסכם».
                  </p>
                </div>
                {(!node.configuration?.entity ||
                  node.configuration.entity === "lead") && (
                  <StatusTriggersOption
                    checked={node.configuration?.fire_status_triggers === true}
                    onChange={(checked) =>
                      handleConfigChange("fire_status_triggers", checked)
                    }
                  />
                )}
              </>
            )}
          </div>

          {/* ── Per-trigger test button ── */}
          {node.step_type === "trigger" && automationId && (
            <div className="border-t pt-4">
              <Button
                variant="outline"
                size="sm"
                className="w-full gap-2 border-dashed hover:border-primary hover:text-primary"
                onClick={() => setShowTriggerTest(true)}
              >
                <TestTube className="h-4 w-4" />
                בדוק טריגר זה
              </Button>
            </div>
          )}
        </SheetContent>
      </Sheet>

      {/* Trigger test panel */}
      {node.step_type === "trigger" && automationId && (
        <TriggerTestPanel
          open={showTriggerTest}
          onOpenChange={setShowTriggerTest}
          automationId={automationId}
          automationName={automationName || "אוטומציה"}
          triggerType={node.action_type || ""}
          triggerConfig={node.configuration}
        />
      )}
    </>
  );
}
