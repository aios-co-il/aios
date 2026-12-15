import { useEffect, useMemo } from "react";
import {
  RecipientsListEditor,
  migrateLegacyRecipients,
} from "@/components/automations/RecipientsListEditor";
import type {
  FieldOption,
  GreenApiActionSettings,
  GreenApiConfigChange,
  WaProvider,
} from "./types";
import { useWaIntegrations } from "./useWaIntegrations";
import { WaExternalConnectionFields } from "./WaExternalConnectionFields";
import { WaIntegrationSelect } from "./WaIntegrationSelect";
import { WaMediaFields } from "./WaMediaFields";
import { WaMessageTemplateField } from "./WaMessageTemplateField";
import { WaRadioRow } from "./WaRadioRow";

const PROVIDERS = [
  { value: "green_api", id: "wa-prov-green", text: "Green API" },
  { value: "manus_wa", id: "wa-prov-manus", text: "Manus WA" },
];
const CONNECTION_MODES = [
  { value: "tenant", id: "gapi-tenant", text: "מהארגון" },
  { value: "external", id: "gapi-external", text: "חיבור חיצוני" },
];
const LEGACY_RECIPIENT_KEYS = [
  "phone_mode",
  "phone_field",
  "manual_phone",
  "group_id_field",
  "manual_group_id",
] as const;

/**
 * Settings of a flow step that sends WhatsApp through Green API or Manus.
 * providerFilter locks the provider (the legacy send_manus_message action).
 */
export function GreenAPIActionConfig({
  tenantId,
  configuration,
  availableFields,
  onConfigChange,
  providerFilter,
}: {
  tenantId: string | undefined;
  configuration: GreenApiActionSettings;
  availableFields: Array<FieldOption>;
  onConfigChange: GreenApiConfigChange;
  providerFilter?: WaProvider;
}) {
  const { data: integrations, isLoading } = useWaIntegrations(
    tenantId,
    providerFilter,
  );
  const greenApiMode =
    providerFilter === "manus_wa"
      ? "tenant"
      : configuration?.green_api_mode || "tenant";
  const selectedProvider: WaProvider =
    providerFilter || (configuration?.wa_provider as WaProvider) || "green_api";
  const filteredIntegrations = useMemo(
    () =>
      (integrations || []).filter(
        (i) => i.integration_type === selectedProvider,
      ),
    [integrations, selectedProvider],
  );

  // Pick the only connection of the provider; clear a stale pick when several remain.
  useEffect(() => {
    if (greenApiMode !== "tenant" || filteredIntegrations.length === 0) {
      return;
    }
    const current = configuration?.green_api_integration_id;
    if (current && filteredIntegrations.some((i) => i.id === current)) {
      return;
    }
    if (filteredIntegrations.length === 1) {
      onConfigChange("green_api_integration_id", filteredIntegrations[0].id);
    } else if (current) {
      onConfigChange("green_api_integration_id", "");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedProvider, filteredIntegrations.length, greenApiMode]);

  return (
    <div className="space-y-4">
      {!providerFilter && (
        <WaRadioRow
          label="ספק WhatsApp"
          value={selectedProvider}
          onChange={(v) => {
            onConfigChange("wa_provider", v);
            onConfigChange("green_api_integration_id", "");
          }}
          options={PROVIDERS}
        />
      )}
      {selectedProvider === "green_api" && (
        <WaRadioRow
          label="מקור חיבור"
          value={greenApiMode}
          onChange={(v) => onConfigChange("green_api_mode", v)}
          options={CONNECTION_MODES}
        />
      )}
      {greenApiMode === "tenant" ? (
        <WaIntegrationSelect
          provider={selectedProvider}
          integrations={filteredIntegrations}
          isLoading={isLoading}
          value={configuration?.green_api_integration_id || ""}
          onChange={(v) => onConfigChange("green_api_integration_id", v)}
        />
      ) : (
        <WaExternalConnectionFields
          configuration={configuration}
          onConfigChange={onConfigChange}
        />
      )}
      <RecipientsListEditor
        tenantId={tenantId}
        availableFields={availableFields}
        value={migrateLegacyRecipients(configuration || {})}
        onChange={(next) => {
          // The list replaces the legacy single-recipient fields.
          onConfigChange("recipients", next);
          for (const key of LEGACY_RECIPIENT_KEYS) {
            if (configuration?.[key]) {
              onConfigChange(key, undefined);
            }
          }
        }}
      />
      <WaMessageTemplateField
        value={configuration?.message_template}
        availableFields={availableFields}
        onConfigChange={onConfigChange}
      />
      <WaMediaFields
        configuration={configuration}
        onConfigChange={onConfigChange}
      />
    </div>
  );
}
