import { supabase } from "@/integrations/supabase/client";

export type SyncManusGroupsResult = {
  success: boolean;
  syncedCount?: number;
  groups?: Array<{ groupId: string; groupChatId: string; name: string }>;
  warning?: string;
  error?: string;
};

/** Pull group membership from Manus Gateway and upsert whatsapp_groups. */
export async function syncCarmenManusGroups(
  tenantId: string,
): Promise<SyncManusGroupsResult> {
  const attempts: Array<{ fn: string; body: Record<string, unknown> }> = [
    { fn: "manus-wa-sync-groups", body: { tenantId } },
    { fn: "manus-wa-status", body: { tenantId, syncGroups: true } },
    { fn: "manage-manus-wa", body: { action: "sync_groups", tenantId } },
  ];

  let lastError = "סנכרון קבוצות נכשל";
  for (const attempt of attempts) {
    try {
      const { data, error } = await supabase.functions.invoke(attempt.fn, {
        body: attempt.body,
      });
      if (data?.success) {
        return data as SyncManusGroupsResult;
      }
      lastError = await extractInvokeError(error, data);
      const missingFn =
        /not found|404|Function.*not|Failed to send a request/i.test(lastError);
      // Keep trying fallbacks when the function is missing / unreachable.
      if (!missingFn && data && data.success === false) {
        break;
      }
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err);
    }
  }
  throw new Error(lastError);
}

/** Best error text from an invoke result: payload, response body, then message. */
async function extractInvokeError(
  error: unknown,
  data: unknown,
): Promise<string> {
  const payload = (data && typeof data === "object" ? data : {}) as {
    error?: string;
    message?: string;
  };
  if (payload.error) {
    return payload.error;
  }
  if (payload.message) {
    return payload.message;
  }

  const ctx =
    error && typeof error === "object"
      ? (error as { context?: Response; message?: string })
      : null;
  if (ctx?.context && typeof ctx.context.json === "function") {
    try {
      const body = (await ctx.context.clone().json()) as {
        error?: string;
        message?: string;
      };
      if (body?.error) {
        return body.error;
      }
      if (body?.message) {
        return body.message;
      }
    } catch {
      /* ignore */
    }
  }
  if (ctx?.message) {
    return ctx.message;
  }
  return "סנכרון קבוצות נכשל";
}
