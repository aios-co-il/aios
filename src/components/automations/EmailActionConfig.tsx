import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { EmailRecipientsListEditor } from "./email-recipients/EmailRecipientsListEditor";
import { migrateLegacyEmailRecipients } from "./email-recipients/migrateLegacyEmailRecipients";
import { EmailWebhookMappingPanel } from "./EmailWebhookMappingPanel";
import { insertVariable } from "./email-action/insertVariable";
import { SenderAddress } from "./email-action/SenderAddress";
import { VariableButtons } from "./email-action/VariableButtons";

interface Props {
  configuration: Record<string, any>;
  availableFields: Array<{ key: string; label: string }>;
  tenantId: string | undefined;
  triggerType?: string;
  automationId?: string;
  onConfigChange: (key: string, value: any) => void;
}

/** The email step: sender, recipients, subject and body templates. */
export function EmailActionConfig({
  configuration,
  availableFields,
  tenantId,
  triggerType,
  automationId,
  onConfigChange,
}: Props) {
  const [subjectCursor, setSubjectCursor] = useState<number | null>(null);
  const [bodyCursor, setBodyCursor] = useState<number | null>(null);
  const systemFields = useMemo(
    () => availableFields.filter((f) => !f.key.startsWith("fb_")),
    [availableFields],
  );
  const fbFields = useMemo(
    () => availableFields.filter((f) => f.key.startsWith("fb_")),
    [availableFields],
  );
  const subject: string = configuration?.subject_template || "";
  const body: string = configuration?.body_template || "";

  return (
    <div className="space-y-4" dir="rtl">
      <div className="rounded-lg border border-sky-500/30 bg-sky-500/10 p-3">
        <p className="text-xs font-semibold text-sky-700">
          שליחת אימייל (Resend)
        </p>
      </div>

      <SenderAddress
        configuration={configuration}
        onConfigChange={onConfigChange}
      />

      <EmailRecipientsListEditor
        tenantId={tenantId}
        availableFields={availableFields}
        value={migrateLegacyEmailRecipients(configuration || {})}
        onChange={(next) => onConfigChange("email_recipients", next)}
      />

      <div className="space-y-2">
        <Label className="text-right block">נושא האימייל (דינמי)</Label>
        <p className="text-[11px] text-muted-foreground text-right">
          השתמש ב-<span dir="ltr">{"{{field_name}}"}</span> — לחץ על שדה למטה
          כדי להוסיף לנושא.
        </p>
        <Input
          value={subject}
          onChange={(e) => onConfigChange("subject_template", e.target.value)}
          onSelect={(e) =>
            setSubjectCursor((e.target as HTMLInputElement).selectionStart)
          }
          placeholder="למשל: עדכון לגבי {{contact_name}}"
          className="text-right"
        />
        <VariableButtons
          systemFields={systemFields}
          fbFields={fbFields}
          onInsert={(key) =>
            onConfigChange(
              "subject_template",
              insertVariable(subject, subjectCursor, key),
            )
          }
        />
      </div>

      <div className="space-y-2">
        <Label className="text-right block">גוף ההודעה</Label>
        <Textarea
          value={body}
          onChange={(e) => onConfigChange("body_template", e.target.value)}
          onSelect={(e) =>
            setBodyCursor((e.target as HTMLTextAreaElement).selectionStart)
          }
          placeholder="שלום {{contact_name}}, ..."
          className="text-right min-h-[120px]"
          rows={5}
        />
        <VariableButtons
          systemFields={systemFields}
          fbFields={fbFields}
          onInsert={(key) =>
            onConfigChange(
              "body_template",
              insertVariable(body, bodyCursor, key),
            )
          }
        />
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="text-xs h-6 px-2 border-primary text-primary"
          title="הנוסח המלא של ההודעות ששלבי התבנית לפני המייל שלחו לאיש הקשר"
          onClick={() =>
            onConfigChange(
              "body_template",
              insertVariable(body, bodyCursor, "sent_messages"),
            )
          }
        >
          💬 תוכן ההודעות שנשלחו
        </Button>
      </div>

      <EmailWebhookMappingPanel
        configuration={configuration}
        availableFields={availableFields}
        triggerType={triggerType}
        automationId={automationId}
      />
    </div>
  );
}
