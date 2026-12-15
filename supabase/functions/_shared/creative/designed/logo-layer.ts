import type { CreativeLayer } from "../types.ts";

/** A new layer with a fresh id. */
export function layer(partial: Omit<CreativeLayer, "id">): CreativeLayer {
  return {
    id: crypto.randomUUID(),
    ...partial,
  };
}

/** Whether the layer is the logo: an image marked as the logo, or an unmarked image that is not an icon. */
function isLogoLayer(layer: CreativeLayer) {
  return (
    layer.type === "image" &&
    (layer.role === "logo" || (!layer.role && !layer.icon))
  );
}

/** The logo as an image layer in the slot (default: bottom left). */
function makeLogoLayer(
  logoUrl: string,
  slot: { x: number; y: number; width: number; height: number } = {
    x: 6,
    y: 86,
    width: 20,
    height: 9,
  },
): CreativeLayer {
  return layer({
    type: "image",
    role: "logo",
    src: logoUrl,
    ...slot,
  });
}

/** The layers with exactly one logo layer showing logoUrl, or none when there is no logo. */
export function ensureLogoLayer(
  layers: Array<CreativeLayer>,
  logoUrl?: string,
  slot?: { x: number; y: number; width: number; height: number },
): Array<CreativeLayer> {
  const withoutLogo = layers.filter((item) => !isLogoLayer(item));
  if (!logoUrl) {
    return withoutLogo;
  }
  const existing = layers.find(isLogoLayer);
  if (existing) {
    return [
      ...withoutLogo,
      {
        ...existing,
        src: logoUrl,
        role: "logo",
        type: "image",
        ...(slot ?? {}),
      },
    ];
  }
  return [...withoutLogo, makeLogoLayer(logoUrl, slot)];
}
