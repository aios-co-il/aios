import { isBuiltInSkinPortrait } from "@/lib/carmenSkinPortraits";

const MINIME_PACK_PREFIX = "/brand/minime-packs/";

/** Org-uploaded skin art should replace pack/classic Mini Me renders in chat and pickers. */
export function prefersMiniMePortraitOverPack(
  image: string | undefined,
  custom?: boolean,
): boolean {
  if (!image || !custom) {
    return false;
  }
  if (isBuiltInSkinPortrait(image) || image.startsWith(MINIME_PACK_PREFIX)) {
    return false;
  }
  return true;
}
