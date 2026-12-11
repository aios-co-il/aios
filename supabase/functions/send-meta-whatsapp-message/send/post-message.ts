// send-meta-whatsapp-message: posts the payload and reads Meta's answer.
import { explainMetaWhatsAppError } from "../../_shared/meta-whatsapp.ts";
import type { CloudApiTransport } from "../../_shared/kapso/cloud-api.ts";
import { reply } from "../respond.ts";

export type GraphResult = Record<string, unknown> & {
  error?: Record<string, unknown> & {
    code?: unknown;
    error_user_msg?: string;
    error_data?: { details?: string };
    message?: string;
  };
  messages?: Array<{ id?: string }>;
};

/** Meta's result, or the answer that explains its error. */
export async function postMessage(
  transport: CloudApiTransport,
  phoneNumberId: string,
  payload: Record<string, unknown>,
): Promise<GraphResult | null | Response> {
  const response = await fetch(
    `${transport.baseUrl}/${phoneNumberId}/messages`,
    {
      method: "POST",
      headers: { ...transport.headers, "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    },
  );
  const result = parseResult(await response.text());
  if (response.ok && !result?.error) {
    return result;
  }
  const detail =
    result?.error?.error_user_msg ||
    result?.error?.error_data?.details ||
    result?.error?.message ||
    null;
  const explained = explainMetaWhatsAppError(result?.error?.code, detail);
  return reply(
    {
      error: explained.messageHe,
      error_label: explained.labelHe,
      ops_hint: explained.opsHintHe,
      retryable: explained.retryable,
      meta_error: result?.error ?? result,
    },
    response.status || 502,
  );
}

/**
 * The JSON answer; text that is not JSON is kept as `raw`. JSON null stays
 * null, as Meta never sends it.
 */
function parseResult(text: string): GraphResult | null {
  try {
    return text ? JSON.parse(text) : {};
  } catch {
    return { raw: text };
  }
}
