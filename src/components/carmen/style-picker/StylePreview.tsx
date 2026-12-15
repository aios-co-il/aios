import { CarmenOrb } from "@/components/carmen/CarmenOrb";
import { MiniMe } from "@/components/carmen/MiniMe/MiniMe";
import { CarmenPortrait } from "@/components/carmen-profile/CarmenPortrait";
import type { CarmenAvatarStyle } from "@/hooks/useCarmenAvatarStyle";
import { CARMEN_ROLES } from "../../../../supabase/functions/_shared/carmen/skin-roles";

/** A row of avatars in the given style. */
export function StylePreview({ style }: { style: CarmenAvatarStyle }) {
  if (style === "character") {
    return (
      <div className="flex h-14 items-center gap-2">
        <CarmenPortrait />
      </div>
    );
  }
  if (style === "minime") {
    return (
      <div className="flex h-14 items-center gap-1" aria-hidden="true">
        {CARMEN_ROLES.slice(0, 6).map((role) => (
          <MiniMe key={role.slug} skin={role.slug} className="w-11" />
        ))}
      </div>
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
