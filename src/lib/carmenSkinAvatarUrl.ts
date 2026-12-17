import { getSkinPortrait } from "@/lib/carmenSkinPortraits";
import type { CarmenAvatarStyle } from "@/hooks/useCarmenAvatarStyle";
import {
  type MinimePackId,
  minimePackPortraitUrl,
} from "../../supabase/functions/_shared/carmen/minime-packs";

/**
 * Avatar URL for a Carmen skin row: upload wins; pack art applies only in the
 * Mini Me org style; otherwise the classic built-in portrait.
 */
export function resolveCarmenSkinAvatarUrl(
  orgStyle: CarmenAvatarStyle,
  packId: MinimePackId,
  slug: string,
  name: string,
  signedUpload?: string | null,
): string | undefined {
  return (
    signedUpload ||
    (orgStyle === "minime" ? minimePackPortraitUrl(packId, slug) : null) ||
    getSkinPortrait(slug, name)
  );
}
