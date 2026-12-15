import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  LEAD_ALERT_MANYCHAT_FIELDS,
  LEAD_ALERT_MANYCHAT_FLOW_NS,
} from "../../leadAlertManyChat";
import type {
  ManyChatActionConfig,
  ManyChatConfigChange,
  ManyChatCustomField,
} from "./types";

export function ManyChatCustomFields({
  configuration,
  onConfigChange,
}: {
  configuration: ManyChatActionConfig;
  onConfigChange: ManyChatConfigChange;
}) {
  const customFields: Array<ManyChatCustomField> = Array.isArray(
    configuration?.custom_fields,
  )
    ? configuration.custom_fields
    : [];

  function fillLeadAlert() {
    onConfigChange("custom_fields", [...LEAD_ALERT_MANYCHAT_FIELDS]);
    onConfigChange(
      "manychat_tag_id",
      configuration?.manychat_tag_id || "93553458",
    );
    onConfigChange("manychat_flow_ns", LEAD_ALERT_MANYCHAT_FLOW_NS);
    onConfigChange("manychat_delivery", "tag");
    onConfigChange("phone_mode", "field");
    onConfigChange("phone_field", "client_phone");
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <Button
          type="button"
          size="sm"
          variant="secondary"
          onClick={fillLeadAlert}
        >
          מלא התראת ליד (DMM)
        </Button>
        <Label className="text-right">Custom Fields ל-ManyChat</Label>
      </div>
      <p className="text-right text-[11px] text-muted-foreground">
        ממולאים לפני הוספת הטאג. הכפתור ממלא את שדות AIOS ל־aios_lead_alert.
      </p>
      {customFields.length > 0 ? (
        <div
          className="space-y-1 rounded border bg-background/60 p-2 text-[11px]"
          dir="ltr"
        >
          {customFields.map((field, idx) => (
            <div
              key={`${field.field_id || field.field_name}-${idx}`}
              className="flex justify-between gap-2"
            >
              <span className="text-muted-foreground truncate">
                {field.value_template}
              </span>
              <span className="font-medium shrink-0">
                {field.field_name || field.field_id}
              </span>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-right text-xs text-muted-foreground">
          אין מיפוי שדות — רק הטאג יופעל.
        </p>
      )}
    </div>
  );
}
