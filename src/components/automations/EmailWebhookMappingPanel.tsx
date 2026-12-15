import { copyToClipboard } from "@/lib/copyToClipboard";
import { useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Copy, Braces } from "lucide-react";
import {
  buildSampleWebhookJson,
  collectEmailMappedFields,
  usageLabel,
} from "@/lib/emailWebhookMapping";
import { AvailableFieldsHint } from "./email-webhook/AvailableFieldsHint";
import { CurlExample } from "./email-webhook/CurlExample";

interface Props {
  configuration: Record<string, any>;
  availableFields: Array<{ key: string; label: string }>;
  triggerType?: string;
  automationId?: string;
}

export function EmailWebhookMappingPanel({
  configuration,
  availableFields,
  triggerType,
  automationId,
}: Props) {
  const mappedFields = useMemo(
    () => collectEmailMappedFields(configuration, availableFields),
    [configuration, availableFields],
  );

  const sampleJson = useMemo(
    () => JSON.stringify(buildSampleWebhookJson(mappedFields), null, 2),
    [mappedFields],
  );

  const webhookUrl =
    triggerType === "inbound_webhook_task" && automationId
      ? `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/automation-flow-webhook?automation_id=${automationId}`
      : null;

  const copy = (text: string, label: string) =>
    void copyToClipboard(text, "הועתק", label);

  if (mappedFields.length === 0) {
    return (
      <AvailableFieldsHint availableFields={availableFields} copy={copy} />
    );
  }

  return (
    <div className="space-y-3 rounded-lg border border-violet-500/30 bg-violet-500/10 p-3">
      <div className="flex items-center gap-2">
        <Braces className="h-4 w-4 text-violet-700" />
        <p className="text-xs font-semibold text-violet-800">
          מיפוי JSON ל-webhook
        </p>
      </div>
      <p className="text-right text-[11px] text-muted-foreground">
        כל מפתח ב-JSON שתשלח ב-webhook זמין כ-
        <span dir="ltr">{"{{field_name}}"}</span> בנושא, בגוף ובנמענים. שם המפתח
        חייב להיות זהה.
      </p>

      <div className="overflow-hidden rounded-md border bg-background/80">
        <table className="w-full text-right text-[11px]">
          <thead className="bg-muted/50">
            <tr>
              <th className="px-2 py-1 font-medium">שימוש בפלו</th>
              <th className="px-2 py-1 font-medium">בפלו</th>
              <th className="px-2 py-1 font-medium" dir="ltr">
                JSON key
              </th>
            </tr>
          </thead>
          <tbody>
            {mappedFields.map((field) => (
              <tr key={field.key} className="border-t">
                <td className="px-2 py-1 text-muted-foreground">
                  {usageLabel(field.usedIn)}
                </td>
                <td className="px-2 py-1">{field.label}</td>
                <td className="px-2 py-1 font-mono" dir="ltr">
                  {field.key}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <Label className="text-right text-xs">JSON לדוגמה לשליחה</Label>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-7 text-xs"
            onClick={() => copy(sampleJson, "JSON לדוגמה הועתק")}
          >
            <Copy className="ml-1 h-3 w-3" />
            העתק JSON
          </Button>
        </div>
        <pre
          dir="ltr"
          className="max-h-48 overflow-auto rounded-md border bg-background p-2 text-left text-[10px]"
        >
          {sampleJson}
        </pre>
      </div>

      {webhookUrl && <CurlExample webhookUrl={webhookUrl} />}
    </div>
  );
}
