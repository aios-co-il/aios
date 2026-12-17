import {
  DEFAULT_GROK_HMAC_HEADER,
  grokWebhookHmacSignature,
  type GrokWebhookAuth,
} from "../agent-channel/grok-webhook.ts";

export type MeetingSummaryGrokWebhookBody = {
  kind: "meeting_summary";
  job_id: string;
  tenant_id: string;
  recording_id: string;
  job_token: string;
  transcript: string | null;
  transcript_via_rpc: boolean;
  summary_job: Record<string, unknown>;
  meeting: Record<string, unknown>;
  title_format: string;
  template_sections: string;
  clients: Array<unknown>;
  team_members: Array<unknown>;
};

export async function postMeetingSummaryGrokWebhook(args: {
  url: string;
  auth: GrokWebhookAuth;
  body: MeetingSummaryGrokWebhookBody;
}): Promise<{ id: string }> {
  const raw = JSON.stringify(args.body);
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Accept: "application/json",
    "User-Agent": "aios-meeting-summary-grok/1.0",
  };
  if (args.auth.mode === "hmac") {
    const header =
      args.auth.signatureHeader?.trim() || DEFAULT_GROK_HMAC_HEADER;
    headers[header] = await grokWebhookHmacSignature(args.auth.secret, raw);
  } else {
    headers.Authorization = `Bearer ${args.auth.secret}`;
  }
  const resp = await fetch(args.url, { method: "POST", headers, body: raw });
  const text = await resp.text();
  if (!resp.ok) {
    throw new Error(
      `Grok meeting webhook ${resp.status}: ${text.slice(0, 400)}`,
    );
  }
  let id = `webhook-${crypto.randomUUID()}`;
  try {
    const data = JSON.parse(text);
    id = String(data?.id || data?.runId || data?.dispatchId || id);
  } catch {
    /* empty */
  }
  return { id };
}
