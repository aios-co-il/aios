import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useTenantPath } from "@/hooks/useTenantPath";
import { ManyChatCustomFields } from "./ManyChatCustomFields";
import { ManyChatPhoneFields } from "./ManyChatPhoneFields";
import { ManyChatTagSelect } from "./ManyChatTagSelect";
import type { ManyChatActionConfig, ManyChatConfigChange } from "./types";

export function ManyChatWhatsAppActionConfig({
  tenantId,
  configuration,
  availableFields,
  onConfigChange,
}: {
  tenantId: string | undefined;
  configuration: ManyChatActionConfig;
  availableFields: Array<{ key: string; label: string }>;
  onConfigChange: ManyChatConfigChange;
}) {
  const { buildPath } = useTenantPath();

  return (
    <div className="space-y-4 rounded-lg border border-sky-500/30 bg-sky-500/10 p-3">
      <div className="flex items-center justify-between gap-2">
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() =>
            window.open(
              buildPath("/manychat-settings"),
              "_blank",
              "noopener,noreferrer",
            )
          }
        >
          הגדרות ManyChat
        </Button>
        <p className="text-right text-xs font-semibold text-sky-700">
          שליחה דרך ManyChat (טאג → Flow)
        </p>
      </div>
      <p className="text-right text-[11px] text-muted-foreground">
        AIOS ממלא Custom Fields, מאמת, ואז מוסיף טאג `aios_lead_alert` (לא
        sendFlow ישיר). ב-Flow של ManyChat חייבים שלבי Set Custom Field + Delay
        לפני התבנית — אחרת אנשי קשר קיימים מקבלים פרמטרים ישנים.
      </p>

      <ManyChatTagSelect
        tenantId={tenantId}
        configuration={configuration}
        onConfigChange={onConfigChange}
      />
      <ManyChatPhoneFields
        configuration={configuration}
        availableFields={availableFields}
        onConfigChange={onConfigChange}
      />
      <ManyChatCustomFields
        configuration={configuration}
        onConfigChange={onConfigChange}
      />

      <div className="space-y-2">
        <Label className="text-right block">הערת טקסט (אופציונלי / ישן)</Label>
        <Textarea
          value={configuration?.message_template || ""}
          onChange={(e) => onConfigChange("message_template", e.target.value)}
          placeholder="לא נשלח ישירות — השליחה דרך Flow ב-ManyChat"
          className="text-right"
          rows={2}
        />
      </div>
    </div>
  );
}
