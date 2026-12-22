import {
  type MiniMeGender,
  miniMeRenderFile,
} from "../../../../supabase/functions/_shared/carmen/minime-gender";
import {
  type MinimePackId,
  minimePackMainUrl,
  minimePackPortraitUrl,
} from "../../../../supabase/functions/_shared/carmen/minime-packs";
import { getCarmenRole } from "../../../../supabase/functions/_shared/carmen/skin-roles";

/** Every Mini Me render, by file path: `./images/<skin>-<gender>.webp`. */
const IMAGES = import.meta.glob<string>("./images/*.webp", {
  eager: true,
  import: "default",
});

/**
 * The render of one skin in one set and pack. In a character pack (לילו), a
 * skin without art of its own, or no skin at all, shows the pack's main
 * character. Otherwise a skin without a render of its own shows the classic
 * Mini Me of that set.
 */
export function miniMeImage(
  skin: string | undefined,
  gender: MiniMeGender,
  packId: MinimePackId,
): string {
  const packUrl =
    minimePackPortraitUrl(packId, skin) ?? minimePackMainUrl(packId);
  if (packUrl) {
    return packUrl;
  }
  const roleSlug = getCarmenRole(skin)?.slug;
  return (
    IMAGES[`./images/${miniMeRenderFile(roleSlug ?? skin, gender)}`] ??
    IMAGES[`./images/${miniMeRenderFile("classic", gender)}`]
  );
}
