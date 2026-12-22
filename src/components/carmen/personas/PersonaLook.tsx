import { useContext } from "react";
import { CarmenOrb } from "@/components/carmen/CarmenOrb";
import { MiniMe } from "@/components/carmen/MiniMe/MiniMe";
import {
  MiniMePackContext,
  OrgMiniMePackContext,
} from "@/components/carmen/MiniMe/miniMePack";
import { CarmenPortrait } from "@/components/carmen-profile/CarmenPortrait";
import type { CarmenAvatarStyle } from "@/hooks/useCarmenAvatarStyle";
import { useCarmenIdentity } from "@/hooks/useCarmenIdentity";
import { CARMEN_CHARACTER } from "@/lib/agentSeats";
import { getSkinPortrait } from "@/lib/carmenSkinPortraits";
import { PersonaOwnPicture } from "./PersonaOwnPicture";
import { personaMinimePack } from "../../../../supabase/functions/_shared/carmen/minime-packs";

/**
 * A character's look at preview size, whatever the org's style is. A built-in
 * shows its own art (Carmen her portrait, לילו her pack), so each card looks
 * like the character it picks, not like the one picked now.
 */
export function PersonaLook({
  look,
  builtinKey,
  imagePath,
}: {
  look: CarmenAvatarStyle;
  builtinKey?: string | null;
  /** A created character's own picture, shown in the illustrated look. */
  imagePath?: string | null;
}) {
  // The org's own Carmen image, as the app shows it; its name is the user's pick, so it is left out.
  const { image, custom, portraitSignedStorage } = useCarmenIdentity();
  // A created character wears the org's pack once picked, so it previews that one.
  const orgPack = useContext(OrgMiniMePackContext);
  if (look === "character" && imagePath) {
    return <PersonaOwnPicture path={imagePath} />;
  }
  if (look === "character") {
    return builtinKey === "carmen" ? (
      <CarmenPortrait
        image={getSkinPortrait("carmen") ?? CARMEN_CHARACTER}
        className="h-12 w-12"
      />
    ) : (
      <CarmenPortrait
        image={image}
        custom={custom}
        className="h-12 w-12"
        signedStorage={portraitSignedStorage}
      />
    );
  }
  if (look === "minime") {
    return (
      <MiniMePackContext.Provider
        value={personaMinimePack(builtinKey) ?? orgPack}
      >
        <MiniMe className="w-12" />
      </MiniMePackContext.Provider>
    );
  }
  return <CarmenOrb className="h-11 w-11" />;
}
