import { supabase } from "@/integrations/supabase/client";

export type CalendarProvider = "direct" | "unified";

export interface CalendarProxyOptions {
  tenantId: string;
  connectionId?: string;
  provider?: CalendarProvider;
}

/** Call the Unified.to calendar proxy for the tenant's connection. */
export async function invokeCalendarProxy(
  action: string,
  body: Record<string, unknown>,
  options: CalendarProxyOptions,
) {
  const { data, error } = await supabase.functions.invoke(
    "unified-calendar-proxy",
    {
      body: {
        action,
        tenant_id: options.tenantId,
        connection_id: options.connectionId,
        ...body,
      },
    },
  );
  if (error) {
    throw error;
  }
  if (data?.needsSetup) {
    throw new Error(
      "היומן לא מחובר. יש לחבר את Google Calendar דרך הגדרות אינטגרציות.",
    );
  }
  return data;
}

/** Call one of the direct Google Calendar edge functions. */
export async function invokeDirectGoogle(
  fnName: string,
  body: Record<string, unknown>,
) {
  const { data, error } = await supabase.functions.invoke(fnName, { body });
  if (error) {
    throw error;
  }
  return data;
}
