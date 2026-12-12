import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import type { StepSectionProps } from "../panel/stepSectionProps";
import type { useWebhookClients } from "./useWebhookClients";
import { WebhookCredentials } from "./WebhookCredentials";

const EXAMPLE = `{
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
}`;

type LeadWebhookTriggerProps = Pick<
  StepSectionProps,
  "node" | "automationId" | "handleConfigChange"
> & { webhookClients: ReturnType<typeof useWebhookClients> };

/** Flow-only lead webhook: routes to a client, never creates a CRM lead. */
export function LeadWebhookTrigger({
  node,
  automationId,
  handleConfigChange,
  webhookClients,
}: LeadWebhookTriggerProps) {
  if (
    node.step_type !== "trigger" ||
    node.action_type !== "inbound_webhook_lead"
  ) {
    return null;
  }
  return (
    <div className="space-y-4 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3">
      <div>
        <p className="text-right text-xs font-semibold text-emerald-700">
          Webhook ליד ישיר לאוטומציה
        </p>
        <p className="text-right text-xs text-muted-foreground">
          כל שדות ה-JSON זמינים בצעדים הבאים. האירוע לא יוצר ליד ב-CRM.
        </p>
      </div>

      <div className="space-y-2">
        <Label className="block text-right">הלקוח שיקבל את הלידים</Label>
        <Select
          value={node.configuration?.client_id || "none"}
          onValueChange={(value) =>
            handleConfigChange("client_id", value === "none" ? null : value)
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

      <WebhookCredentials
        functionName="automation-lead-webhook"
        automationId={automationId}
        secret={node.configuration?.webhook_secret}
        onSecretChange={(secret) =>
          handleConfigChange("webhook_secret", secret)
        }
      >
        <p className="text-right text-[11px] text-muted-foreground">
          אפשר לשלוח `form_data`, `answers`, `questions_and_answers`, או כל JSON
          שטוח. יש לשלוח את הסוד ב-header ולא ב-URL. היעד באקשן WhatsApp צריך
          להיות `client_phone`. אם לא נבחר לקוח קבוע, אפשר לשלוח `client_id`
          ב-payload כדי לנתב 100 לקוחות דרך אותה אוטומציה.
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
          <pre dir="ltr" className="mt-2 overflow-x-auto text-left text-[10px]">
            {EXAMPLE}
          </pre>
        </details>
      </WebhookCredentials>
    </div>
  );
}
