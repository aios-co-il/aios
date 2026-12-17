import { logCarmenReplyDispatch } from "./reply-send-log.ts";

export async function postCarmenActionStepSend(input: {
  fnName: string;
  supabaseUrl: string;
  serviceKey: string;
  body: Record<string, unknown>;
  waTraceId: string | null;
  automationId: string;
  integrationId: string | null;
  tenantId: string;
  isGroup: boolean;
}): Promise<boolean> {
  logCarmenReplyDispatch({
    waTraceId: input.waTraceId,
    fnName: input.fnName,
    automationId: input.automationId,
    integrationId: input.integrationId,
    tenantId: input.tenantId,
    isGroup: input.isGroup,
  });
  try {
    const res = await fetch(
      `${input.supabaseUrl}/functions/v1/${input.fnName}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${input.serviceKey}`,
        },
        body: JSON.stringify(input.body),
      },
    );
    if (!res.ok) {
      const txt = await res.text().catch(() => "");
      console.error("[carmen-route] action-step send failed", {
        status: res.status,
        body: txt.slice(0, 300),
      });
      return false;
    }
    return true;
  } catch (err) {
    console.error("[carmen-route] action-step send error", String(err));
    return false;
  }
}
