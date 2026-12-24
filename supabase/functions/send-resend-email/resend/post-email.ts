import { RESEND_API_KEY } from "../config.ts";
import type { ResendEmailPayload } from "../types.ts";

/** Posts one message to Resend; returns status and parsed JSON body. */
export async function postResendEmail(
  payload: ResendEmailPayload,
): Promise<{ ok: boolean; status: number; json: unknown }> {
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });
  const json = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, json };
}
