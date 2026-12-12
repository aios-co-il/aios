import { Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { buildSampleWebhookJsonFromAvailableFields } from "@/lib/emailWebhookMapping";

interface Props {
  availableFields: Array<{ key: string; label: string }>;
  copy: (text: string, label: string) => void;
}

/**
 * Shown while the email maps no {{fields}}: a sample JSON of every field the
 * trigger offers, with a button to copy it.
 */
export function AvailableFieldsHint({ availableFields, copy }: Props) {
  const allFieldsJson = JSON.stringify(
    buildSampleWebhookJsonFromAvailableFields(availableFields),
    null,
    2,
  );
  return (
    <div className="space-y-2 rounded-lg border border-dashed p-3">
      <p className="text-right text-xs text-muted-foreground">
        הוסף {"{{שדות}}"} לנושא / גוף / נמען — או השתמש בשדות הזמינים מהטריגר:
      </p>
      <pre
        dir="ltr"
        className="max-h-40 overflow-auto rounded-md border bg-background p-2 text-left text-[10px]"
      >
        {allFieldsJson}
      </pre>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="w-full h-8 text-xs"
        onClick={() => copy(allFieldsJson, "JSON שדות הטריגר הועתק")}
      >
        <Copy className="ml-1 h-3 w-3" />
        העתק JSON שדות זמינים
      </Button>
    </div>
  );
}
