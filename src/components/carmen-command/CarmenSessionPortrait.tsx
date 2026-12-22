import { useCarmenIdentity } from "@/hooks/useCarmenIdentity";
import { useCarmenAvatarStyle } from "@/hooks/useCarmenAvatarStyle";
import { CarmenAvatar } from "@/components/carmen/CarmenAvatar";
import { CARMEN_CHARACTER } from "@/lib/agentSeats";
import { useSignedPortraitDisplay } from "@/hooks/useSignedPortraitDisplay";
import { CarmenOrbBuddy } from "@/components/carmen/CarmenOrbBuddy";
import { getRoleOrbTint } from "../../../supabase/functions/_shared/carmen/skin-roles";
import type { CarmenFaceState } from "./carmenFaceState";

/**
 * The assistant's picture in the middle of an empty session chat, whole and
 * in the flow of the chat, so it never covers the page or the messages.
 */
export function CarmenSessionPortrait({
  faceState,
}: {
  faceState: CarmenFaceState;
}) {
  const identity = useCarmenIdentity();
  const { style } = useCarmenAvatarStyle();
  const sessionPortrait = useSignedPortraitDisplay({
    image: identity.image,
    fallbackImage: CARMEN_CHARACTER,
    signedStorage: identity.portraitSignedStorage,
  });
  return (
    <figure className="carmen-session-portrait" aria-label={identity.name}>
      <div className="carmen-session-portrait-frame">
        {style === "character" ? (
          <img
            key={sessionPortrait.src}
            src={sessionPortrait.src}
            alt=""
            onError={sessionPortrait.onImgError}
            className={`carmen-session-character ${identity.identityCustom ? "is-custom" : ""} ${identity.packArt ? "is-pack" : ""}`}
          />
        ) : style === "orbs" ? (
          // Deep green glass on the light card; dark mode turns it see-through.
          <div className="carmen-session-orb orb-deep">
            <CarmenOrbBuddy
              tint={getRoleOrbTint(identity.activeSkin)}
              state={faceState}
            />
          </div>
        ) : (
          <div className="carmen-session-orb">
            <CarmenAvatar
              skin={identity.activeSkin}
              image={identity.image}
              name={identity.name}
              custom={identity.custom}
              signedStorage={identity.portraitSignedStorage}
              state={faceState}
              className="h-full w-full"
            />
          </div>
        )}
      </div>
      <figcaption className="carmen-session-caption">
        <span className="carmen-session-dot" />
        {identity.name}
        <span>
          {faceState === "listening"
            ? "מקשיבה"
            : faceState === "speaking"
              ? "מדברת"
              : "איתך"}
        </span>
      </figcaption>
    </figure>
  );
}
