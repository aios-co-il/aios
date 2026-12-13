import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { useTenantPath } from "@/hooks/useTenantPath";
import { MetaIntegrationSelect } from "./MetaIntegrationSelect";
import { MetaPhoneTarget } from "./MetaPhoneTarget";
import { MetaRadioRow } from "./MetaRadioRow";
import { MetaTemplateFields } from "./MetaTemplateFields";
import { MetaTextMessageFields } from "./MetaTextMessageFields";
import type {
  FieldOption,
  MetaConfigChange,
  MetaWhatsAppActionSettings,
} from "./types";
import { useMetaWhatsAppIntegrations } from "./useMetaWhatsAppIntegrations";
import { useMetaWhatsAppTemplates } from "./useMetaWhatsAppTemplates";

const SEND_MODES = [
  { value: "text", id: "meta-send-text", text: "טקסט (חלון 24 שעות)" },
  { value: "template", id: "meta-send-template", text: "תבנית מאושרת" },
];

/** Settings of a flow step that sends through the tenant's official Meta WhatsApp. */
export function MetaWhatsAppActionConfig({
  tenantId,
  configuration,
  availableFields,
  onConfigChange,
}: {
  tenantId: string | undefined;
  configuration: MetaWhatsAppActionSettings;
  availableFields: Array<FieldOption>;
  onConfigChange: MetaConfigChange;
}) {
  const { buildPath } = useTenantPath();
  const sendMode =
    configuration?.send_mode === "template" ? "template" : "text";
  const { data: integrations = [], isLoading } =
    useMetaWhatsAppIntegrations(tenantId);
  const selectedIntegrationId =
    configuration?.meta_whatsapp_integration_id || "";
  const { data: templates = [], isFetching: loadingTemplates } =
    useMetaWhatsAppTemplates(tenantId, selectedIntegrationId, sendMode);

  useEffect(() => {
    if (!integrations.length) {
      return;
    }
    const current = configuration?.meta_whatsapp_integration_id;
    const stillValid =
      current && integrations.some((row) => row.id === current);
    if (!stillValid && integrations.length === 1) {
      onConfigChange("meta_whatsapp_integration_id", integrations[0].id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [integrations.length]);

  return (
    <div className="space-y-4 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3">
      <div className="flex items-center justify-between gap-2">
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() =>
            window.open(
              buildPath("/meta-whatsapp-settings"),
              "_blank",
              "noopener,noreferrer",
            )
          }
        >
          ניהול ויצירת תבניות
        </Button>
        <p className="text-right text-xs font-semibold text-emerald-700">
          שליחה דרך Meta WhatsApp הרשמי
        </p>
      </div>
      <p className="text-right text-[11px] text-muted-foreground">
        מחוץ לחלון 24 שעות חובה לשלוח תבנית מאושרת. קבוצות אינן נתמכות ב-Cloud
        API.
      </p>

      <MetaIntegrationSelect
        integrations={integrations}
        isLoading={isLoading}
        selectedIntegrationId={selectedIntegrationId}
        onConfigChange={onConfigChange}
      />
      <MetaRadioRow
        label="סוג שליחה"
        value={sendMode}
        onChange={(value) => onConfigChange("send_mode", value)}
        options={SEND_MODES}
      />
      {sendMode === "text" ? (
        <MetaTextMessageFields
          messageTemplate={configuration?.message_template}
          availableFields={availableFields}
          onConfigChange={onConfigChange}
        />
      ) : (
        <MetaTemplateFields
          configuration={configuration}
          templates={templates}
          loadingTemplates={loadingTemplates}
          onConfigChange={onConfigChange}
        />
      )}
      <MetaPhoneTarget
        configuration={configuration}
        availableFields={availableFields}
        onConfigChange={onConfigChange}
      />
    </div>
  );
}
