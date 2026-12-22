import type { StepSectionProps } from "../panel/stepSectionProps";
import { WebhookCredentials } from "./WebhookCredentials";

const EXAMPLE = `{
  "external_id": "evt-123",
  "title": "כותרת לדוגמה",
  "notes": "תיאור חופשי",
  "contact_name": "ישראל ישראלי",
  "phone": "0501234567",
  "email": "user@example.com",
  "custom_field": "כל שדה נוסף עובר לפלוו"
}`;

/** Per-automation inbound webhook: free JSON in, no CRM record created. */
export function TaskWebhookTrigger({
  node,
  automationId,
  handleConfigChange,
}: Pick<StepSectionProps, "node" | "automationId" | "handleConfigChange">) {
  if (
    node.step_type !== "trigger" ||
    node.action_type !== "inbound_webhook_task"
  ) {
    return null;
  }
  return (
    <div className="space-y-4 rounded-lg border border-sky-500/30 bg-sky-500/10 p-3">
      <div>
        <p className="text-right text-xs font-semibold text-sky-700">
          Webhook ייעודי לאוטומציה זו
        </p>
        <p className="text-right text-xs text-muted-foreground">
          כל שדות ה-JSON יהיו זמינים בצעדים הבאים. לא נוצר ליד, משימה או רשומה
          אחרת ב-CRM.
        </p>
      </div>

      <WebhookCredentials
        functionName="automation-flow-webhook"
        automationId={automationId}
        secret={node.configuration?.webhook_secret}
        onSecretChange={(secret) =>
          handleConfigChange("webhook_secret", secret)
        }
      >
        <p className="text-right text-[11px] text-muted-foreground">
          שלח POST עם JSON חופשי. הסוד חייב להגיע ב-header `x-webhook-secret`,
          לא ב-URL. כל מפתח ב-JSON זמין כ-
          {"{{field_name}}"} בצעדים הבאים.
        </p>
        <details className="rounded-md border bg-background/70 p-2">
          <summary className="cursor-pointer text-right text-xs font-medium">
            הצג JSON לדוגמה
          </summary>
          <pre dir="ltr" className="mt-2 overflow-x-auto text-left text-[10px]">
            {EXAMPLE}
          </pre>
        </details>
      </WebhookCredentials>
    </div>
  );
}
