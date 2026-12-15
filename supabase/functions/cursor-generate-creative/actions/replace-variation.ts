import { json } from "../http.ts";
import type { CreativeRequest } from "../request/read.ts";
import { applyVariationImage } from "../variations/apply-image.ts";
import { replaceNonce } from "../variations/image.ts";

/** Replace one variation's image; authorised by the per-variation replace nonce. */
export async function replaceVariation({
  body,
  tenantId,
  itemId,
}: CreativeRequest): Promise<Response> {
  const variationId = String(body.variation_id ?? "");
  const imageBase64 = String(body.image_base64 ?? "");
  const nonce = String(body.replace_nonce ?? "");
  if (!variationId || !imageBase64 || !nonce) {
    return json(
      {
        error: "variation_id, image_base64, and replace_nonce are required",
      },
      400,
    );
  }
  const expected = await replaceNonce(variationId, itemId);
  if (nonce !== expected) {
    return json({ error: "invalid replace_nonce" }, 401);
  }
  const result = await applyVariationImage({
    itemId,
    tenantId,
    variationId,
    imageBase64,
    storageKey: `cursor/replace-${variationId}.png`,
    assetMeta: {
      source: "cursor_creative_replace",
      variation_id: variationId,
    },
  });
  return json({ ok: true, ...result });
}
