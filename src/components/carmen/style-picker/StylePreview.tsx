import { CarmenOrb } from "@/components/carmen/CarmenOrb";
import { useContext } from "react";
import { MiniMe } from "@/components/carmen/MiniMe/MiniMe";
import {
  MiniMePackContext,
  OrgMiniMePackContext,
} from "@/components/carmen/MiniMe/miniMePack";
import { CarmenPortrait } from "@/components/carmen-profile/CarmenPortrait";
import type { CarmenAvatarStyle } from "@/hooks/useCarmenAvatarStyle";
import { CARMEN_ROLES } from "../../../../supabase/functions/_shared/carmen/skin-roles";

/** A row of avatars in the given style, in the organization's own Mini Me pack. */
export function StylePreview({ style }: { style: CarmenAvatarStyle }) {
  const orgPack = useContext(OrgMiniMePackContext);
  if (style === "character") {
    return (
      <div className="flex h-14 items-center gap-2">
        <CarmenPortrait />
      </div>
    );
  }
  if (style === "minime") {
    return (
      <MiniMePackContext.Provider value={orgPack}>
        <div className="flex h-14 items-center gap-1" aria-hidden="true">
          {CARMEN_ROLES.slice(0, 6).map((role) => (
            <MiniMe key={role.slug} skin={role.slug} className="w-11" />
          ))}
        </div>
      </MiniMePackContext.Provider>
    );
  }
  return (
    <div className="flex h-14 items-center gap-2" aria-hidden="true">
      {CARMEN_ROLES.slice(0, 6).map((role) => (
        <CarmenOrb
          key={role.slug}
          tint={role.orbTint ?? undefined}
          className="h-9 w-9"
        />
      ))}
    </div>
  );
}
