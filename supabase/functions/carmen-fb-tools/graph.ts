import type { MetaAd } from "./contracts.ts";

export const FB_VERSION = "v21.0";

/** Serialize Graph parameters without changing provider-specific wire fields. */
export async function fbPost(path: string, params: object, token: string) {
  const body = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v == null) {
      continue;
    }
    body.set(k, typeof v === "object" ? JSON.stringify(v) : String(v));
  }
  body.set("access_token", token);
  const r = await fetch(`https://graph.facebook.com/${FB_VERSION}/${path}`, {
    method: "POST",
    body,
  });
  const json: MetaAd = await r.json();
  return { ok: r.ok && !json?.error, json };
}
/** Read the requested source ad or creative fields from Graph. */
export async function fbGet<T extends MetaAd = MetaAd>(
  path: string | undefined,
  fields: string,
  token: string,
): Promise<T> {
  const r = await fetch(
    `https://graph.facebook.com/${FB_VERSION}/${path}?fields=${encodeURIComponent(fields)}&access_token=${token}`,
  );
  return await r.json();
}
