import { useNavigate } from "react-router-dom";
import { Maximize2 } from "lucide-react";
import { useTenantPath } from "@/hooks/useTenantPath";
import { useCarmenIdentity } from "@/hooks/useCarmenIdentity";
import { useCarmenAvatarStyle } from "@/hooks/useCarmenAvatarStyle";
import { CarmenAvatar } from "@/components/carmen/CarmenAvatar";
import { CARMEN_CHARACTER } from "@/lib/agentSeats";
import { useSignedPortraitDisplay } from "@/hooks/useSignedPortraitDisplay";
import { CarmenOrbBuddy } from "@/components/carmen/CarmenOrbBuddy";
import { getRoleOrbTint } from "../../../supabase/functions/_shared/carmen/skin-roles";
import type { useDraggableCard } from "./useDraggableCard";
import type { CarmenFaceState } from "./carmenFaceState";

/** Below this width the card hides the status word and keeps only the name. */
const COMPACT_CARD_PX = 140;

interface CarmenSessionVideoCardProps {
  videoCard: ReturnType<typeof useDraggableCard>;
  faceState: CarmenFaceState;
  onClose?: () => void;
  /** Hide the "open full page" button when Carmen is already full page. */
  showExpand?: boolean;
}

/** Draggable Carmen portrait card shown during a work session. */
export function CarmenSessionVideoCard({
  videoCard,
  faceState,
  onClose,
  showExpand = true,
}: CarmenSessionVideoCardProps) {
  const navigate = useNavigate();
  const { buildPath, isReady } = useTenantPath();
  const identity = useCarmenIdentity();
  const { style } = useCarmenAvatarStyle();
  const sessionPortrait = useSignedPortraitDisplay({
    image: identity.image,
    fallbackImage: CARMEN_CHARACTER,
    signedStorage: identity.portraitSignedStorage,
  });
  const compact = videoCard.size < COMPACT_CARD_PX;
  return (
    <div
      ref={videoCard.ref}
      className={`carmen-session-video${compact ? " is-compact" : ""}`}
      aria-label={identity.name}
      title="אפשר לגרור את החלון"
      style={videoCard.style}
      {...videoCard.handlers}
    >
      {showExpand && (
        <button
          type="button"
          title="פתח במסך מלא — הגדרות וכלים"
          aria-label={`פתח את ${identity.name} במסך מלא — הגדרות וכלים`}
          disabled={!isReady}
          onClick={() => {
            navigate(buildPath("command-center"));
            onClose?.();
          }}
          className="carmen-session-expand absolute right-2 top-2 z-10 flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-card/70 text-foreground backdrop-blur-sm transition-colors hover:bg-card focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-40 dark:border-white/20 dark:bg-slate-950/60 dark:text-white dark:hover:bg-slate-800"
        >
          <Maximize2 className="h-4 w-4" />
        </button>
      )}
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
      <button
        type="button"
        className="carmen-session-resize"
        title="גרירה לשינוי הגודל"
        aria-label={`שינוי הגודל של החלון של ${identity.name}`}
        {...videoCard.resizeHandle}
      />
      <div className="carmen-session-caption">
        <span className="carmen-session-dot" />
        {identity.name}
        <span>
          {faceState === "listening"
            ? "מקשיבה"
            : faceState === "speaking"
              ? "מדברת"
              : "איתך"}
        </span>
      </div>
    </div>
  );
}
