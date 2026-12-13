// Svix-style signature headers for the meeting-bot-webhook characterization
// seeds: good, stale-version, wrong and missing signatures, under both the
// webhook-* and svix-* header names.
import { pick } from "../_shared/testing/seeded.ts";

/** The whsec_ secret the signed seeds use (base64 of "recall-test-key"). */
export const SECRET = "whsec_" + btoa("recall-test-key");

/** Headers for one seeded delivery of `raw`. */
export async function signature(
  r: () => number,
  raw: string,
  seed: number,
): Promise<Record<string, string>> {
  const id = "msg-" + seed;
  const ts = "1765533600";
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode("recall-test-key"),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(`${id}.${ts}.${raw}`),
  );
  const good = btoa(String.fromCharCode(...new Uint8Array(sig)));
  const value = pick(r, [
    `v1,${good}`,
    `v1,${good}`,
    `v0,${good} v1,${good}`,
    "v1,AAAA",
    "",
  ]);
  const svix = r() < 0.4;
  const out: Record<string, string> = {};
  if (r() > 0.05) {
    out[svix ? "svix-id" : "webhook-id"] = id;
  }
  out[svix ? "svix-timestamp" : "webhook-timestamp"] = ts;
  if (value) {
    out[svix ? "svix-signature" : "webhook-signature"] = value;
  }
  return out;
}
