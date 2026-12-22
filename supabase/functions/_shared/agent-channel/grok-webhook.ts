/** GitHub-style webhook header when grok_webhook_signature_header is null. */
export const DEFAULT_GROK_HMAC_HEADER = "X-Hub-Signature-256";

export type GrokWebhookAuthMode = "bearer" | "hmac";

export type GrokWebhookAuth = {
  mode: GrokWebhookAuthMode;
  secret: string;
  signatureHeader?: string | null;
};

/** HMAC-SHA256 of the raw body, as sha256=&lt;hex&gt; (GitHub / Standard Webhooks style). */
export async function grokWebhookHmacSignature(
  secret: string,
  rawBody: string,
): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(rawBody),
  );
  const hex = [...new Uint8Array(sig)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
  return `sha256=${hex}`;
}

export async function fireGrokBotWebhook(args: {
  task: string;
  context: string;
  url: string;
  /** Legacy single Bearer key; ignored when auth is set. */
  key?: string;
  auth?: GrokWebhookAuth;
}): Promise<{ id: string; url: string }> {
  const url = args.url.trim();
  if (!url) {
    throw new Error("Grok Bot webhook URL is empty.");
  }

  const auth =
    args.auth ??
    (args.key?.trim()
      ? { mode: "bearer" as const, secret: args.key.trim() }
      : null);
  if (!auth?.secret) {
    throw new Error("Grok Bot webhook secret is not configured.");
  }

  const task = args.task.trim();
  if (!task) {
    throw new Error("Grok Bot webhook requires a non-empty task.");
  }

  const body = JSON.stringify({
    task: task.length > 100_000 ? task.slice(0, 100_000) : task,
    context: args.context,
  });

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Accept: "application/json",
    "User-Agent": "aios-agent-channel/1.0",
  };
  if (auth.mode === "hmac") {
    const header = auth.signatureHeader?.trim() || DEFAULT_GROK_HMAC_HEADER;
    headers[header] = await grokWebhookHmacSignature(auth.secret, body);
  } else {
    headers.Authorization = `Bearer ${auth.secret}`;
  }

  const resp = await fetch(url, { method: "POST", headers, body });
  const raw = await resp.text();
  if (!resp.ok) {
    let detail = raw.slice(0, 400);
    try {
      detail =
        JSON.parse(raw)?.error?.message || JSON.parse(raw)?.message || detail;
    } catch {
      /* keep */
    }
    throw new Error(`Grok Bot webhook ${resp.status}: ${detail}`);
  }
  let id = `webhook-${crypto.randomUUID()}`;
  try {
    const data = JSON.parse(raw);
    id = String(data?.id || data?.runId || data?.dispatchId || id);
  } catch {
    /* empty body is fine */
  }
  return { id, url: "Grok Bot Direct" };
}
