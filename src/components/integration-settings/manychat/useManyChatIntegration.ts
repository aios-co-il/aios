import { useState } from "react";
import { skipToken, useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import {
  integrationHasCredential,
  TENANT_INTEGRATION_PUBLIC_COLUMNS,
  toClientIntegration,
} from "@/lib/tenantIntegrationsClient";

/** The meeting-notification fields of the ManyChat settings. */
export interface MeetingFields {
  triggerName: string;
  dateFieldId: string;
  timeFieldId: string;
  locationFieldId: string;
  contactNameFieldId: string;
}

const NO_ROWS = "PGRST116";
const DEFAULT_MEETING: MeetingFields = {
  triggerName: "meeting_scheduled",
  dateFieldId: "",
  timeFieldId: "",
  locationFieldId: "",
  contactNameFieldId: "",
};

/** A stored setting as the form holds it, or the fallback when it is empty. */
function text(value: unknown, fallback = "") {
  return (value as string) || fallback;
}

/** The meeting fields stored in the row's settings JSON. */
function readMeeting(settings: unknown): MeetingFields {
  const value = (settings ?? {}) as Record<string, unknown>;
  const custom = (value.meeting_custom_fields ?? {}) as Record<string, unknown>;
  return {
    triggerName: text(value.meeting_trigger_name, "meeting_scheduled"),
    dateFieldId: text(custom.meeting_date),
    timeFieldId: text(custom.meeting_time),
    locationFieldId: text(custom.meeting_location),
    contactNameFieldId: text(custom.contact_name),
  };
}

/** The tenant's ManyChat row and the form fields loaded from it. */
export function useManyChatIntegration(tenantId: string | null | undefined) {
  const [apiKey, setApiKey] = useState("");
  const [meeting, setMeeting] = useState<MeetingFields>(DEFAULT_MEETING);

  const { data: integration, isLoading } = useQuery({
    queryKey: ["manychat-integration", tenantId],
    queryFn: tenantId
      ? async () => {
          const { data, error } = await supabase
            .from("tenant_integrations")
            .select(TENANT_INTEGRATION_PUBLIC_COLUMNS)
            .eq("tenant_id", tenantId)
            .eq("integration_type", "manychat")
            .maybeSingle();
          if (error && error.code !== NO_ROWS) {
            throw error;
          }
          if (data) {
            setApiKey("");
            setMeeting(readMeeting(data.settings));
          }
          return data ? toClientIntegration(data) : null;
        }
      : skipToken,
  });

  return {
    integration,
    isLoading,
    isActive: Boolean(integration?.is_active),
    hasCredential: integration ? integrationHasCredential(integration) : false,
    apiTokenLast4: integration?.api_token_last_4 ?? null,
    apiKey,
    setApiKey,
    meeting,
    setMeetingField: (field: keyof MeetingFields, value: string) =>
      setMeeting((current) => ({ ...current, [field]: value })),
  };
}

export type ManyChatIntegrationState = ReturnType<
  typeof useManyChatIntegration
>;
