import { CarmenOrb } from "@/components/carmen/CarmenOrb";
import type { OrbBuddyState } from "@/components/carmen/CarmenOrbBuddy";
import { MiniMe } from "@/components/carmen/MiniMe/MiniMe";
import { CarmenPortrait } from "@/components/carmen-profile/CarmenPortrait";
import { useCarmenAvatarStyle } from "@/hooks/useCarmenAvatarStyle";
import { cn } from "@/lib/utils";
import { prefersMiniMePortraitOverPack } from "@/lib/carmenMinimePortrait";
import { getRoleOrbTint } from "../../../supabase/functions/_shared/carmen/skin-roles";

interface CarmenAvatarProps {
  /** Skin (role) slug: picks the orb color in the orb style. */
  skin?: string | null;
  /** Character style only: the portrait image and whether it is custom. */
  image?: string;
  custom?: boolean;
  signedStorage?: { tenantId: string; path: string };
  name?: string;
  /** Session face states while in the Mini Me style. */
  state?: OrbBuddyState;
  /** Size classes; the default matches the portrait (44px). */
  className?: string;
}

/**
 * Carmen as the organization chose to show her: the Mini Me (default), a
 * glass orb in the skin's color, or the illustrated character portrait.
 */
export function CarmenAvatar({
  skin,
  image,
  custom,
  signedStorage,
  name = "כרמן",
  state,
  className,
}: CarmenAvatarProps) {
  const { style } = useCarmenAvatarStyle();

  if (style === "character") {
    return (
      <CarmenPortrait
        image={image}
        name={name}
        custom={custom}
        signedStorage={signedStorage}
        className={className}
      />
    );
  }
  if (style === "minime") {
    if (prefersMiniMePortraitOverPack(image, custom)) {
      return (
        <CarmenPortrait
          image={image}
          name={name}
          custom
          signedStorage={signedStorage}
          className={className}
        />
      );
    }
    return (
      <span className={cn("inline-block h-11 w-11 align-middle", className)}>
        <MiniMe
          skin={skin}
          state={state}
          label={name}
          className="h-full w-full"
        />
      </span>
    );
  }
  return (
    <CarmenOrb
      tint={getRoleOrbTint(skin)}
      label={name}
      className={cn("h-11 w-11 align-middle", className)}
    />
  );
}
