import { SB_SERVICE, SB_URL } from "./config.ts";

/** POST `payload` to edge function `name` as the service role; a non-JSON answer reads as {}. */
export async function invokeEdgeFn(name: string, payload: unknown) {
  const r = await fetch(`${SB_URL}/functions/v1/${name}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${SB_SERVICE}`,
      "Content-Type": "application/json",
      apikey: SB_SERVICE,
    },
    body: JSON.stringify(payload),
  });
  const json = await r.json().catch(() => ({}));
  return { ok: r.ok, status: r.status, json };
}
