import { useMutation } from "@tanstack/react-query";
import { FunctionsHttpError } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import type { GrokSettingsInput } from "./useProjectGrokSettings";

export type MeetingSummaryGrokSave = GrokSettingsInput & {
  enabled: boolean;
  fallback_minutes: number;
};

async function invoke(body: Record<string, unknown>): Promise<void> {
  const { data, error } = await supabase.functions.invoke<{ ok?: boolean }>(
    "meeting-summary-grok-settings",
    { body },
  );
  if (error) {
    throw new Error(await errorText(error));
  }
  if (!data?.ok) {
    throw new Error("Save failed");
  }
}

async function errorText(error: Error): Promise<string> {
  if (error instanceof FunctionsHttpError) {
    const payload = await error.context.json().catch(() => null);
    if (payload && typeof payload.error === "string") {
      return payload.error;
    }
  }
  return error.message;
}

export function useLoadMeetingSummaryGrokSettings(tenantId: string) {
  return async () => {
    const { data, error } = await supabase.functions.invoke<{
      ok?: boolean;
      row?: Record<string, unknown> | null;
    }>("meeting-summary-grok-settings", {
      body: { tenant_id: tenantId, action: "load" },
    });
    if (error) {
      throw new Error(await errorText(error));
    }
    return data?.row ?? null;
  };
}

export function useSaveMeetingSummaryGrokSettings(tenantId: string) {
  return useMutation({
    mutationFn: (args: MeetingSummaryGrokSave) =>
      invoke({
        tenant_id: tenantId,
        action: "save",
        enabled: args.enabled,
        fallback_minutes: args.fallback_minutes,
        grok_webhook_url: args.grok_webhook_url.trim() || null,
        grok_webhook_auth: args.grok_webhook_auth || null,
        grok_webhook_signature_header:
          args.grok_webhook_signature_header.trim() || null,
        grok_webhook_secret: args.grok_webhook_secret.trim() || undefined,
        clear_grok_webhook_secret: args.clear_grok_webhook_secret,
      }),
  });
}
